"use strict";

const express = require("express");
const authController = require("./authController");
const authenticationRateLimit = require("../../middleware/authRateLimit");
const { requireAuth } = require("../../middleware/authenticate");
const {
    validateLogin,
    validateForgotPassword,
    validatePasswordChange,
    validateProfileUpdate,
    validateRegistration,
    validateVerificationCode
} = require("../../middleware/authValidation");

const router = express.Router();

router.get("/login", authController.renderLogin);
router.get("/register", authController.renderRegister);
router.get("/forgot-password", authController.renderForgotPassword);
router.get("/verify-email", authController.renderVerification);
router.post("/auth/register", authenticationRateLimit, validateRegistration, authController.register);
router.post("/auth/login", authenticationRateLimit, validateLogin, authController.login);
router.post("/auth/forgot-password", authenticationRateLimit, validateForgotPassword, authController.forgotPassword);
router.post("/auth/verify-email", authenticationRateLimit, validateVerificationCode, authController.verifyEmail);
router.post("/auth/verify-email/resend", authenticationRateLimit, authController.resendVerification);
router.post("/auth/logout", requireAuth, authController.logout);
router.post("/auth/profile", requireAuth, validateProfileUpdate, authController.updateProfile);
router.post("/auth/password", requireAuth, validatePasswordChange, authController.changePassword);

module.exports = router;
