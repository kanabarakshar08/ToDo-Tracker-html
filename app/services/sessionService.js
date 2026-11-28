"use strict";

const crypto = require("node:crypto");
const Session = require("../models/Session");

function hashToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}

async function findActiveSession(token, userId) {
    const tokenHash = hashToken(token);
    const session = await Session.findOne({
        token: tokenHash,
        user_id: userId,
        expires_at: { $gt: new Date() }
    }).select("+token");
    if (session) return session;

    await Session.deleteOne({ token: tokenHash });
    return null;
}

async function storeSession(userId, token, expiresAt) {
    await Session.create({
        user_id: userId,
        token: hashToken(token),
        expires_at: expiresAt
    });
}

async function deleteSession(token) {
    if (!token) return;
    await Session.deleteOne({ token: hashToken(token) });
}

async function deleteUserSessions(userId) {
    await Session.deleteMany({ user_id: userId });
}

module.exports = { deleteSession, deleteUserSessions, findActiveSession, storeSession };
