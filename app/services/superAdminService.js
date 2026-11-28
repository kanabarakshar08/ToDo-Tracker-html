"use strict";

const mongoose = require("mongoose");
const User = require("../models/User");
const Role = require("../models/Role");
const sessionService = require("./sessionService");
const AppError = require("../utils/AppError");

async function getSuperAdminDashboard() {
    const [users, roles] = await Promise.all([
        User.find().sort({ createdAt: -1 }).select("name email role isActive emailVerified createdAt"),
        Role.find().sort({ name: 1 }).select("name displayName")
    ]);
    const counts = { superuser: 0, admin: 0, user: 0, active: 0, inactive: 0 };
    users.forEach(user => {
        counts[user.role] += 1;
        counts[user.isActive ? "active" : "inactive"] += 1;
    });
    return { users, roles, counts };
}

async function updateUser(userId, actingUser, { role, isActive }) {
    if (!mongoose.isValidObjectId(userId)) {
        throw new AppError("The selected user is invalid.", 400);
    }
    const user = await User.findById(userId).select("+tokenVersion");
    if (!user) throw new AppError("The selected user was not found.", 404);
    if (user.id === actingUser.id) {
        throw new AppError("You cannot change your own role or account status.", 400);
    }
    if (user.role === "superuser") {
        throw new AppError("The Super Admin account cannot be changed here.", 400);
    }
    if (role !== undefined) {
        const roleRecord = await Role.findOne({ name: role });
        if (!roleRecord) throw new AppError("Select a valid role.", 400);
        user.role = roleRecord.name;
        user.roleId = roleRecord._id;
    }
    if (isActive !== undefined) user.isActive = isActive;
    user.tokenVersion += 1;
    await user.save();
    await sessionService.deleteUserSessions(user._id);
    return user;
}

module.exports = { getSuperAdminDashboard, updateUser };
