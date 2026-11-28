"use strict";

const authService = require("../../services/authService");
const { getPageData } = require("../../services/pageDataService");
const AppError = require("../../utils/AppError");
const {
    TOKEN_COOKIE_NAME,
    VERIFICATION_COOKIE_NAME,
    authCookieOptions,
    clearAuthCookie,
    clearVerificationCookie,
    verificationCookieOptions,
} = require("../../config/auth");

function getPostLoginDestination(user) {
    return user && user.role === "superuser" ? "/super-admin" : "/dashboard";
}

function renderLogin(request, response) {
    if (response.locals.currentUser)
        return response.redirect(
            303,
            getPostLoginDestination(response.locals.currentUser),
        );
    response.render("login", {
        ...getPageData("login"),
        authError: null,
        sessionExpired: request.query.expired === "1",
        passwordReset: request.query.reset === "1",
    });
}

function renderRegister(_request, response) {
    if (response.locals.currentUser)
        return response.redirect(
            303,
            getPostLoginDestination(response.locals.currentUser),
        );
    response.render("register", {
        ...getPageData("register"),
        authError: null,
    });
}

function renderVerification(request, response) {
    if (response.locals.currentUser)
        return response.redirect(
            303,
            getPostLoginDestination(response.locals.currentUser),
        );
    if (!request.cookies[VERIFICATION_COOKIE_NAME])
        return response.redirect(303, "/login");
    const verificationAction = authService.getVerificationAction(
        request.cookies[VERIFICATION_COOKIE_NAME],
    );
    response.render("verify-email", {
        ...getPageData("verify-email"),
        authError: null,
        codeResent: request.query.resent === "1",
        verificationAction,
    });
}

function renderForgotPassword(request, response) {
    if (response.locals.currentUser)
        return response.redirect(
            303,
            getPostLoginDestination(response.locals.currentUser),
        );
    response.render("forgot-password", {
        ...getPageData("forgot-password"),
        authError: null,
    });
}

async function register(request, response) {
    const { challenge } = await authService.register({
        name: request.body.name,
        email: request.body.email,
        password: request.body.password,
    });
    response.set("Cache-Control", "no-store");
    response.cookie(
        VERIFICATION_COOKIE_NAME,
        challenge.token,
        verificationCookieOptions(),
    );
    response.redirect(303, "/verify-email");
}

// async function login(request, response) {
//     const { challenge } = await authService.login({
//         email: request.body.email,
//         password: request.body.password,
//     });
//     response.set("Cache-Control", "no-store");
//     response.cookie(
//         VERIFICATION_COOKIE_NAME,
//         challenge.token,
//         verificationCookieOptions(),
//     );
//     response.redirect(303, "/verify-email");
// }
async function login(request, response, next) {
    try {
        console.log("LOGIN: Starting authentication");

        const { challenge } = await authService.login({
            email: request.body.email,
            password: request.body.password
        });

        console.log("LOGIN: Authentication and verification challenge completed");

        response.set("Cache-Control", "no-store");
        response.cookie(
            VERIFICATION_COOKIE_NAME,
            challenge.token,
            verificationCookieOptions()
        );

        response.redirect(303, "/verify-email");
    } catch (error) {
        console.error("LOGIN FAILED:", {
            name: error.name,
            message: error.message,
            code: error.code,
            stack: error.stack
        });

        next(error);
    }
}

async function forgotPassword(request, response) {
    const challenge = await authService.startPasswordReset(request.body.email);
    response.set("Cache-Control", "no-store");
    response.cookie(
        VERIFICATION_COOKIE_NAME,
        challenge.token,
        verificationCookieOptions(),
    );
    response.redirect(303, "/verify-email");
}

async function verifyEmail(request, response) {
    const verificationAction = authService.getVerificationAction(
        request.cookies[VERIFICATION_COOKIE_NAME],
    );
    if (
        verificationAction === "forgot-password" &&
        request.body.confirmNewPassword !== request.body.newPassword
    ) {
        throw new AppError("Password confirmation does not match.", 400);
    }
    const result = await authService.verifyEmailCode(
        request.cookies[VERIFICATION_COOKIE_NAME],
        request.body.code,
        request.body.newPassword,
    );
    clearVerificationCookie(response);
    if (result.passwordReset) {
        clearAuthCookie(response);
        response.set("Cache-Control", "no-store");
        return response.redirect(303, "/login?reset=1");
    }
    const { token, user } = result;
    response.cookie(TOKEN_COOKIE_NAME, token, authCookieOptions());
    response.set("Cache-Control", "no-store");
    response.redirect(303, getPostLoginDestination(user));
}

async function resendVerification(request, response) {
    const challenge = await authService.resendVerificationCode(
        request.cookies[VERIFICATION_COOKIE_NAME],
    );
    response.cookie(
        VERIFICATION_COOKIE_NAME,
        challenge.token,
        verificationCookieOptions(),
    );
    response.set("Cache-Control", "no-store");
    response.redirect(303, "/verify-email?resent=1");
}

async function logout(request, response) {
    await authService.logout(request.authToken);
    clearAuthCookie(response);
    clearVerificationCookie(response);
    response.redirect(303, "/");
}

async function updateProfile(request, response) {
    const { challenge } = await authService.updateProfile(request.user, {
        name: request.body.name,
        email: request.body.email,
    });
    if (challenge) {
        clearAuthCookie(response);
        response.cookie(
            VERIFICATION_COOKIE_NAME,
            challenge.token,
            verificationCookieOptions(),
        );
        response.set("Cache-Control", "no-store");
        return response.redirect(303, "/verify-email");
    }
    response.redirect(303, "/profile?updated=1");
}

async function changePassword(request, response) {
    const { token } = await authService.changePassword(request.user, {
        currentPassword: request.body.currentPassword,
        newPassword: request.body.newPassword,
    });
    response.cookie(TOKEN_COOKIE_NAME, token, authCookieOptions());
    response.set("Cache-Control", "no-store");
    response.redirect(303, "/profile?passwordChanged=1");
}

module.exports = {
    changePassword,
    forgotPassword,
    login,
    logout,
    renderForgotPassword,
    renderVerification,
    register,
    resendVerification,
    renderLogin,
    renderRegister,
    verifyEmail,
    updateProfile,
};
