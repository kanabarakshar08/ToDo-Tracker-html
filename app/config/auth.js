"use strict";

const env = require("./env");
const AppError = require("../utils/AppError");

const TOKEN_COOKIE_NAME = "taskflow_token";
const VERIFICATION_COOKIE_NAME = "taskflow_verification";
const TOKEN_LIFETIME_SECONDS = 2 * 60 * 60;
const VERIFICATION_LIFETIME_SECONDS = 10 * 60;
const TOKEN_ISSUER = "taskflow";
const TOKEN_AUDIENCE = "taskflow-web";
const VERIFICATION_AUDIENCE = "taskflow-email-verification";

function assertAuthConfiguration() {
    if (Buffer.byteLength(env.jwtSecret, "utf8") < 32 || env.jwtSecret === env.mongoUri) {
        throw new Error("JWT_SECRET must be a separate random secret containing at least 32 bytes; do not reuse DB_URL. Generate one with: node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\"");
    }
}

function authCookieOptions() {
    return {
        httpOnly: true,
        secure: env.nodeEnv === "production",
        sameSite: "strict",
        path: "/",
        maxAge: TOKEN_LIFETIME_SECONDS * 1000
    };
}

function verificationCookieOptions() {
    return {
        httpOnly: true,
        secure: env.nodeEnv === "production",
        sameSite: "strict",
        path: "/",
        maxAge: VERIFICATION_LIFETIME_SECONDS * 1000
    };
}

function clearAuthCookie(response) {
    response.clearCookie(TOKEN_COOKIE_NAME, {
        httpOnly: true,
        secure: env.nodeEnv === "production",
        sameSite: "strict",
        path: "/"
    });
}

function clearVerificationCookie(response) {
    response.clearCookie(VERIFICATION_COOKIE_NAME, {
        httpOnly: true,
        secure: env.nodeEnv === "production",
        sameSite: "strict",
        path: "/"
    });
}

function getEmailConfigurationError() {
    const missing = [];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.emailSender)) missing.push("BREVO_SENDER_EMAIL");
    if (env.nodeEnv === "production") {
        if (!env.brevoApiKey) missing.push("BREVO_API_KEY (required for production email on Render Free)");
    } else if (!env.brevoApiKey) {
        if (!env.smtpHost) missing.push("SMTP_HOST");
        if (![465, 587].includes(env.smtpPort)) missing.push("SMTP_PORT (465 or 587)");
        if (!env.smtpUser) missing.push("SMTP_USER");
        if (!env.smtpPassword) missing.push("SMTP_PASSWORD");
    }
    return missing.length
        ? `Configure ${missing.join(", ")} in .env. BREVO_API_KEY must be a Brevo API key; SMTP_PASSWORD must be a Brevo SMTP key.`
        : null;
}

function assertEmailConfiguration() {
    const message = getEmailConfigurationError();
    if (message) throw new AppError(message, 503);
}

function assertSuperUserConfiguration() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.superUserEmail)
        || env.superUserPassword.length < 8
        || Buffer.byteLength(env.superUserPassword, "utf8") > 72) {
        throw new Error("Set SUPER_USER_PASSWORD in .env to a password between 8 and 72 UTF-8 bytes for the initial Super Admin account.");
    }
}

module.exports = {
    TOKEN_AUDIENCE,
    TOKEN_COOKIE_NAME,
    TOKEN_ISSUER,
    TOKEN_LIFETIME_SECONDS,
    VERIFICATION_AUDIENCE,
    VERIFICATION_COOKIE_NAME,
    VERIFICATION_LIFETIME_SECONDS,
    assertEmailConfiguration,
    assertAuthConfiguration,
    assertSuperUserConfiguration,
    authCookieOptions,
    clearAuthCookie,
    clearVerificationCookie,
    getEmailConfigurationError,
    verificationCookieOptions
};
