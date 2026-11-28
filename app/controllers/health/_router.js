"use strict";

const express = require("express");
const healthController = require("./healthController");

const router = express.Router();

router.get("/", healthController.getHealth);

module.exports = router;
