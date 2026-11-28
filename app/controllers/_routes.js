"use strict";

const express = require("express");
const authRoutes = require("./auth/_router");
const companyRoutes = require("./company/_router");
const healthRoutes = require("./health/_router");
const pageRoutes = require("./pages/_router");
const projectRoutes = require("./projects/_router");
const superAdminRoutes = require("./super-admin/_router");
const taskRoutes = require("./tasks/_router");

const router = express.Router();

router.use("/api/health", healthRoutes);
router.use("/", authRoutes);
router.use("/", companyRoutes);
router.use("/", superAdminRoutes);
router.use("/tasks", taskRoutes);
router.use("/projects", projectRoutes);
router.use("/", pageRoutes);

module.exports = router;
