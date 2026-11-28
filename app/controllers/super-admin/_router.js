"use strict";

const express = require("express");
const superAdminController = require("./superAdminController");
const { requireAuth, requireSuperUser } = require("../../middleware/authenticate");

const router = express.Router();

router.get("/super-admin", requireAuth, requireSuperUser, superAdminController.renderDashboard);
router.post("/super-admin/users/:userId", requireAuth, requireSuperUser, superAdminController.updateUser);

module.exports = router;
