"use strict";

const crypto = require("node:crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Role = require("../models/Role");
const Verification = require("../models/Verification");
const env = require("../config/env");
const {
    TOKEN_AUDIENCE,
    TOKEN_ISSUER,
    TOKEN_LIFETIME_SECONDS,
    VERIFICATION_AUDIENCE,
    VERIFICATION_LIFETIME_SECONDS
} = require("../config/auth");
const AppError = require("../utils/AppError");
const { sendVerificationEmail } = require("./emailService");
const sessionService = require("./sessionService");

const dummyPasswordHash = bcrypt.hash(crypto.randomBytes(32).toString("hex"), 12);
const MAX_VERIFICATION_ATTEMPTS = 5;
const ACTION_SECTIONS = Object.freeze({
    signup: "register",
    login: "login",
    "email-change": "email_change",
    "forgot-password": "forgot_password"
});

function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        email: user.email,
        profileImage: user.profileImage || "",
        role: user.role,
        isActive: user.isActive,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    };
}

async function createAccessToken(user) {
    const expiresAt = new Date(Date.now() + TOKEN_LIFETIME_SECONDS * 1000);
    const token = jwt.sign(
        { ver: user.tokenVersion || 0, jti: crypto.randomUUID() },
        env.jwtSecret,
        {
            algorithm: "HS256",
            audience: TOKEN_AUDIENCE,
            expiresIn: TOKEN_LIFETIME_SECONDS,
            issuer: TOKEN_ISSUER,
            subject: user.id
        }
    );
    await sessionService.storeSession(user.id, token, expiresAt);
    return token;
}

function hashVerificationCode(challengeId, code) {
    return crypto.createHmac("sha256", env.jwtSecret)
        .update(`${challengeId}:${code}`)
        .digest("hex");
}

function createVerificationToken(userId, action, challengeId) {
    return jwt.sign(
        { purpose: "email-verification", action, challengeId },
        env.jwtSecret,
        {
            algorithm: "HS256",
            audience: VERIFICATION_AUDIENCE,
            expiresIn: VERIFICATION_LIFETIME_SECONDS,
            issuer: TOKEN_ISSUER,
            subject: String(userId)
        }
    );
}

async function createVerificationChallenge(user, action) {
    const section = ACTION_SECTIONS[action];
    if (!section) throw new Error("Unsupported verification action.");

    const challengeId = crypto.randomBytes(32).toString("hex");
    const code = String(crypto.randomInt(100000, 1000000));
    const expiryTime = new Date(Date.now() + VERIFICATION_LIFETIME_SECONDS * 1000);
    await Verification.deleteMany({ user_id: user._id, section });
    await Verification.create({
        user_id: user._id,
        token: hashVerificationCode(challengeId, code),
        section,
        challenge_id: challengeId,
        expiry_time: expiryTime
    });

    await sendVerificationEmail({
        email: user.email,
        name: user.name,
        code,
        purpose: action
    });

    return { token: createVerificationToken(user.id, action, challengeId) };
}

function readVerificationToken(token) {
    if (typeof token !== "string" || !token) {
        throw new AppError("Your verification session is missing. Sign in again to request a new code.", 400);
    }

    try {
        const claims = jwt.verify(token, env.jwtSecret, {
            algorithms: ["HS256"],
            audience: VERIFICATION_AUDIENCE,
            issuer: TOKEN_ISSUER
        });
        if (claims.purpose !== "email-verification"
            || !Object.hasOwn(ACTION_SECTIONS, claims.action)
            || typeof claims.sub !== "string"
            || typeof claims.challengeId !== "string") {
            throw new AppError("Your verification session is invalid. Sign in again to request a new code.", 400);
        }
        return claims;
    } catch (error) {
        if (error instanceof AppError) throw error;
        if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
            throw new AppError("Your verification session expired. Sign in again to request a new code.", 400);
        }
        throw error;
    }
}

function getVerificationAction(token) {
    return readVerificationToken(token).action;
}

async function register({ name, email, password }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.exists({ email: normalizedEmail })) {
        throw new AppError("An account with this email already exists.", 409);
    }

    const role = await Role.findOne({ name: "user" });
    if (!role) throw new Error("The default user role has not been seeded.");
    const user = await User.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        role: role.name,
        roleId: role._id
    });
    const challenge = await createVerificationChallenge(user, "signup");
    return { challenge };
}

async function login({ email, password }) {
    const user = await User.findOne({ email: email.trim().toLowerCase() })
        .select("+password +tokenVersion");
    if (!user) {
        await bcrypt.compare(password, await dummyPasswordHash);
        throw new AppError("Email or password is incorrect.", 401);
    }

    const validPassword = await user.comparePassword(password);
    if (!validPassword || !user.isActive) {
        throw new AppError("Email or password is incorrect.", 401);
    }

    return { challenge: await createVerificationChallenge(user, "login") };
}

async function verifyEmailCode(token, code, newPassword) {
    const claims = readVerificationToken(token);
    if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
        throw new AppError("Enter the six-digit verification code from your email.", 400);
    }
    if (claims.action === "forgot-password"
        && (typeof newPassword !== "string"
            || newPassword.length < 8
            || Buffer.byteLength(newPassword, "utf8") > 72)) {
        throw new AppError("Password must be at least 8 characters and no more than 72 UTF-8 bytes.", 400);
    }

    const user = await User.findById(claims.sub).select("+tokenVersion");
    if (!user || !user.isActive) {
        await Verification.deleteOne({ challenge_id: claims.challengeId });
        throw new AppError("This verification code is no longer valid. Request a new one.", 400);
    }

    const section = ACTION_SECTIONS[claims.action];
    const verification = await Verification.findOne({
        user_id: user._id,
        challenge_id: claims.challengeId,
        section,
        expiry_time: { $gt: new Date() }
    }).select("+token +attempts +challenge_id");
    if (!verification) {
        await Verification.deleteOne({ user_id: user._id, challenge_id: claims.challengeId });
        throw new AppError("This verification code expired. Sign in again to request a new one.", 400);
    }

    const submittedHash = hashVerificationCode(claims.challengeId, code);
    const storedHash = Buffer.from(verification.token, "hex");
    const submittedBuffer = Buffer.from(submittedHash, "hex");
    const validCode = storedHash.length === submittedBuffer.length
        && crypto.timingSafeEqual(storedHash, submittedBuffer);
    if (!validCode) {
        const failedAttempt = await Verification.findOneAndUpdate(
            {
                _id: verification._id,
                expiry_time: { $gt: new Date() },
                attempts: { $lt: MAX_VERIFICATION_ATTEMPTS }
            },
            { $inc: { attempts: 1 } },
            { new: true }
        ).select("+attempts");
        if (!failedAttempt) {
            await Verification.deleteOne({ _id: verification._id });
            throw new AppError("This verification code is no longer valid. Request a new one.", 400);
        }
        const attemptsRemaining = failedAttempt.attempts < MAX_VERIFICATION_ATTEMPTS;
        if (!attemptsRemaining) await Verification.deleteOne({ _id: verification._id });
        throw new AppError(
            attemptsRemaining
                ? "That code is incorrect. Check your email and try again."
                : "Too many incorrect codes. Sign in again to request a new one.",
            400
        );
    }

    const consumedVerification = await Verification.findOneAndDelete({
        _id: verification._id,
        token: verification.token,
        expiry_time: { $gt: new Date() }
    });
    if (!consumedVerification) {
        throw new AppError("This verification code is no longer valid. Request a new one.", 400);
    }

    if (claims.action === "forgot-password") {
        user.password = newPassword;
        user.tokenVersion += 1;
        await user.save();
        await sessionService.deleteUserSessions(user._id);
        return { user: publicUser(user), passwordReset: true };
    }

    user.emailVerified = true;
    await user.save();
    if (claims.action === "email-change") await sessionService.deleteUserSessions(user._id);

    return {
        user: publicUser(user),
        token: await createAccessToken(user),
        passwordReset: false
    };
}

async function startPasswordReset(email) {
    const user = await User.findOne({ email: email.trim().toLowerCase(), isActive: true });
    if (user) return createVerificationChallenge(user, "forgot-password");

    const challengeId = crypto.randomBytes(32).toString("hex");
    return { token: createVerificationToken(new mongoose.Types.ObjectId(), "forgot-password", challengeId) };
}

async function resendVerificationCode(token) {
    const claims = readVerificationToken(token);
    const user = await User.findById(claims.sub);
    const section = ACTION_SECTIONS[claims.action];
    const existing = user && await Verification.exists({
        user_id: user._id,
        challenge_id: claims.challengeId,
        section,
        expiry_time: { $gt: new Date() }
    });
    if (!user || !user.isActive || !existing) {
        throw new AppError("This verification session has expired. Sign in again to request a new code.", 400);
    }

    return createVerificationChallenge(user, claims.action);
}

async function updateProfile(user, { name, email }) {
    const account = await User.findById(user.id).select("+tokenVersion");
    if (!account || !account.isActive) {
        throw new AppError("Your account is no longer available.", 401);
    }

    const normalizedEmail = email.trim().toLowerCase();
    account.name = name.trim();
    if (normalizedEmail === account.email) {
        await account.save();
        return { challenge: null };
    }
    if (await User.exists({ email: normalizedEmail, _id: { $ne: account._id } })) {
        throw new AppError("An account with this email already exists.", 409);
    }

    account.email = normalizedEmail;
    account.emailVerified = false;
    account.tokenVersion += 1;
    await account.save();
    await sessionService.deleteUserSessions(account._id);
    return { challenge: await createVerificationChallenge(account, "email-change") };
}

async function changePassword(user, { currentPassword, newPassword }) {
    const account = await User.findById(user.id).select("+password +tokenVersion");
    if (!account || !account.isActive) {
        throw new AppError("Your account is no longer available.", 401);
    }
    if (!(await account.comparePassword(currentPassword))) {
        throw new AppError("Your current password is incorrect.", 400);
    }

    account.password = newPassword;
    account.tokenVersion += 1;
    await account.save();
    await sessionService.deleteUserSessions(account._id);
    return {
        user: publicUser(account),
        token: await createAccessToken(account)
    };
}

async function logout(token) {
    await sessionService.deleteSession(token);
}

module.exports = {
    changePassword,
    createAccessToken,
    getVerificationAction,
    login,
    logout,
    publicUser,
    readVerificationToken,
    register,
    resendVerificationCode,
    startPasswordReset,
    updateProfile,
    verifyEmailCode
};
