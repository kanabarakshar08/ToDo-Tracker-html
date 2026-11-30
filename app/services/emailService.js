"use strict";

const path = require("node:path");
const ejs = require("ejs");
const axios = require("axios");
const nodemailer = require("nodemailer");
const env = require("../config/env");
const { assertEmailConfiguration } = require("../config/auth");
const AppError = require("../utils/AppError");

async function sendWithBrevoApi(message) {
    try {
        const response = await axios.post(
            "https://api.brevo.com/v3/smtp/email",
            message,
            {
                headers: {
                    "api-key": env.brevoApiKey,
                    "Content-Type": "application/json",
                    Accept: "application/json"
                },
                timeout: 15_000
            }
        );
        return response.data;
    } catch (error) {
        if (axios.isAxiosError(error)) {
            console.error("Brevo email error:", {
                status: error.response?.status,
                data: error.response?.data,
                message: error.message
            });
        }
        throw error;
    }
}

async function sendVerificationEmail({ email, name, code, purpose }) {
    assertEmailConfiguration();
    const isWelcome = purpose === "signup";
    const isEmailChange = purpose === "email-change";
    const isPasswordReset = purpose === "forgot-password";
    const textInstruction = isWelcome
        ? "Verify your email address"
        : isEmailChange ? "Verify your new email address"
            : isPasswordReset ? "Use this code to reset your password" : "Use this code to sign in";
    const html = await ejs.renderFile(
        path.join(__dirname, "..", "..", "views", "emails", "verification.ejs"),
        { name, code, isWelcome, isEmailChange, isPasswordReset }
    );

    try {
        const subject = isWelcome
            ? "Welcome to TaskFlow - verify your email"
            : isEmailChange ? "Verify your new TaskFlow email"
                : isPasswordReset ? "Your TaskFlow password reset code" : "Your TaskFlow sign-in code";
        const text = `${isWelcome ? `Welcome to TaskFlow, ${name}.` : `Hello ${name},`} ${textInstruction}: ${code}. It expires in 10 minutes.`;

        if (env.brevoApiKey) {
            await sendWithBrevoApi({
                sender: { email: env.emailSender, name: env.emailSenderName },
                to: [{ email, name }],
                subject,
                textContent: text,
                htmlContent: html
            });
        } else {
            const transport = nodemailer.createTransport({
                host: env.smtpHost,
                port: env.smtpPort,
                secure: env.smtpPort === 465,
                requireTLS: env.smtpPort === 587,
                connectionTimeout: 10_000,
                greetingTimeout: 10_000,
                socketTimeout: 15_000,
                auth: {
                    user: env.smtpUser,
                    pass: env.smtpPassword
                },
                tls: { minVersion: "TLSv1.2" }
            });
            await transport.sendMail({
                from: { address: env.emailSender, name: env.emailSenderName },
                to: email,
                subject,
                text,
                html
            });
        }
    } catch (error) {
        if (!axios.isAxiosError(error)) {
            console.error("Verification email delivery failed.", {
                purpose,
                code: error.code,
                command: error.command,
                responseCode: error.responseCode
            });
        }
        throw new AppError(
            "Email delivery is temporarily unavailable. Please try again later. If you were registering, your account may already exist; sign in later to request a new verification code.",
            503
        );
    }
}

module.exports = { sendVerificationEmail };
