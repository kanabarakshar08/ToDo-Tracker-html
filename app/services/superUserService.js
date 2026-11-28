"use strict";

const { seedSuperAdmin } = require("../seeders/superAdminSeeder");

module.exports = { ensureSuperUser: seedSuperAdmin };
