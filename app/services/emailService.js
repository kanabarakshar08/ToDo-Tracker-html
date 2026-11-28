"use strict";

const path = require("node:path");
const ejs = require("ejs");
const nodemailer = require("nodemailer");
const env = require("../config/env");
const { assertEmailConfiguration } = require("../config/auth");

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
        subject: isWelcome
            ? "Welcome to TaskFlow - verify your email"
            : isEmailChange ? "Verify your new TaskFlow email"
                : isPasswordReset ? "Your TaskFlow password reset code" : "Your TaskFlow sign-in code",
        text: `${isWelcome ? `Welcome to TaskFlow, ${name}.` : `Hello ${name},`} ${textInstruction}: ${code}. It expires in 10 minutes.`,
        html
    });
}

module.exports = { sendVerificationEmail };
