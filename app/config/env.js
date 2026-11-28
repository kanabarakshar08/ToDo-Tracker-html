"use strict";

const path = require("node:path");
const dns = require("node:dns");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "..", "..", ".env") });

const dnsServersSetting = process.env.NODE_DNS_SERVERS;
if (dnsServersSetting) {
    const dnsServers = dnsServersSetting.split(",").map(server => server.trim());
    if (dnsServers.some(server => !server)) {
        throw new Error("NODE_DNS_SERVERS must be a comma-separated list of DNS server IP addresses.");
    }
    dns.setServers(dnsServers);
}

const port = Number(process.env.PORT || 3000);
const smtpPort = Number(process.env.SMTP_PORT || 587);
const isRender = process.env.RENDER === "true";
const nodeEnv = process.env.NODE_ENV || (isRender ? "production" : "development");

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port between 1 and 65535.");
}

module.exports = Object.freeze({
    nodeEnv,
    isRender,
    isProduction: nodeEnv === "production" || isRender,
    port,
    mongoUri: process.env.DB_URL || process.env.MONGODB_URI || "",
    jwtSecret: process.env.JWT_SECRET || "",
    brevoApiKey: process.env.BREVO_API_KEY || "",
    smtpHost: process.env.SMTP_HOST || "",
    smtpPort,
    smtpUser: process.env.SMTP_USER || "",
    smtpPassword: process.env.SMTP_PASSWORD || "",
    emailSender: process.env.BREVO_SENDER_EMAIL || "",
    emailSenderName: process.env.BREVO_SENDER_NAME || "TaskFlow",
    superUserEmail: (process.env.SUPER_USER_EMAIL || "kanabarakshar08@gmail.com").trim().toLowerCase(),
    superUserPassword: process.env.SUPER_USER_PASSWORD || ""
});
