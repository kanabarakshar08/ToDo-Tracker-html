"use strict";

const superAdminService = require("../../services/superAdminService");
const { getPageData } = require("../../services/pageDataService");

async function renderDashboard(request, response) {
    const dashboard = await superAdminService.getSuperAdminDashboard();
    response.render("super-admin", {
        ...getPageData("super-admin", request.user),
        queryUpdated: request.query.updated === "1",
        users: dashboard.users.map(user => ({
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            emailVerified: user.emailVerified,
            createdAt: user.createdAt
        })),
        roles: dashboard.roles,
        counts: dashboard.counts,
        authError: null
    });
}

async function updateUser(request, response) {
    await superAdminService.updateUser(request.params.userId, request.user, {
        role: request.body.role,
        isActive: request.body.isActive === "true"
            ? true
            : request.body.isActive === "false"
                ? false
                : undefined
    });
    response.redirect(303, "/super-admin?updated=1");
}

module.exports = { renderDashboard, updateUser };
