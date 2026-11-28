"use strict";

const mongoose = require("mongoose");

const sessionSchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },
    token: {
        type: String,
        required: true,
        unique: true,
        select: false
    },
    expires_at: {
        type: Date,
        required: true,
        expires: 0
    }
}, { timestamps: true, collection: "sessions" });

module.exports = mongoose.model("Session", sessionSchema);
