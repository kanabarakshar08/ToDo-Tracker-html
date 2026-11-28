"use strict";

const User = require("../models/User");
const { seedRoles } = require("./rolesSeeder");
const env = require("../config/env");

async function seedSuperAdmin() {
    const roles = await seedRoles();
    const superAdminRole = roles.get("superuser");
    const existing = await User.findOne({ email: env.superUserEmail })
        .select("+password +tokenVersion");

    if (existing) {
        if (existing.role !== "superuser"
            && !(await existing.comparePassword(env.superUserPassword))) {
            throw new Error("The configured Super Admin email already belongs to a different account. Resolve the role conflict before starting TaskFlow.");
        }
        existing.name = "Super Admin";
        existing.role = superAdminRole.name;
        existing.roleId = superAdminRole._id;
        existing.emailVerified = true;
        if (existing.isModified("role") || existing.isModified("roleId")) {
            existing.tokenVersion += 1;
        }
        await existing.save();
        return existing;
    }

    return User.create({
        name: "Super Admin",
        email: env.superUserEmail,
        password: env.superUserPassword,
        role: superAdminRole.name,
        roleId: superAdminRole._id,
        emailVerified: true
    });
}

module.exports = { seedSuperAdmin };
