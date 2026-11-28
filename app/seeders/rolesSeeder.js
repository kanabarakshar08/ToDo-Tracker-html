"use strict";

const Role = require("../models/Role");
const User = require("../models/User");

const DEFAULT_ROLES = [
    { name: "user", displayName: "User", description: "Standard workspace access." },
    { name: "admin", displayName: "Administrator", description: "Administrative workspace access." },
    { name: "superuser", displayName: "Super Admin", description: "Full system administration access." }
];

async function seedRoles() {
    const roles = new Map();
    for (const roleData of DEFAULT_ROLES) {
        const role = await Role.findOneAndUpdate(
            { name: roleData.name },
            { $setOnInsert: roleData },
            { new: true, upsert: true, runValidators: true }
        );
        roles.set(role.name, role);
        await User.updateMany(
            { role: role.name, roleId: null },
            { $set: { roleId: role._id } }
        );
    }
    return roles;
}

module.exports = { seedRoles };
