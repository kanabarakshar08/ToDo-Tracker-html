"use strict";

const mongoose = require("mongoose");

const verificationSchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    token: {
        type: String,
        required: true,
        select: false
    },
    section: {
        type: String,
        enum: ["login", "register", "forgot_password", "email_change"],
        required: true
    },
    challenge_id: {
        type: String,
        required: true,
        unique: true,
        select: false
    },
    attempts: {
        type: Number,
        default: 0,
        select: false
    },
    expiry_time: {
        type: Date,
        required: true,
        expires: 0
    }
}, { timestamps: true, collection: "verifications" });

verificationSchema.index({ user_id: 1, section: 1 });

module.exports = mongoose.model("Verification", verificationSchema);
