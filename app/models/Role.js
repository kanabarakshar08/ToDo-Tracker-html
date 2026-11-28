"use strict";

const mongoose = require("mongoose");

const roleSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        enum: ["user", "admin", "superuser"],
        unique: true,
        trim: true,
        lowercase: true
    },
    displayName: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        trim: true,
        maxlength: 200
    }
}, { timestamps: true });

module.exports = mongoose.model("Role", roleSchema);
