"use strict";

const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "..", "..", ".env") });

const port = Number(process.env.PORT || 3000);
const smtpPort = Number(process.env.SMTP_PORT || 587);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port between 1 and 65535.");
}

module.exports = Object.freeze({
    nodeEnv: process.env.NODE_ENV || "development",
    port,
    mongoUri: process.env.MONGODB_URI || "",
    jwtSecret: process.env.JWT_SECRET || "",
    smtpHost: process.env.SMTP_HOST || "",
    smtpPort,
    smtpUser: process.env.SMTP_USER || "",
    smtpPassword: process.env.SMTP_PASSWORD || "",
    emailSender: process.env.BREVO_SENDER_EMAIL || "",
    emailSenderName: process.env.BREVO_SENDER_NAME || "TaskFlow",
    superUserEmail: (process.env.SUPER_USER_EMAIL || "kanabarakshar@gmail.com").trim().toLowerCase(),
    superUserPassword: process.env.SUPER_USER_PASSWORD || ""
});
