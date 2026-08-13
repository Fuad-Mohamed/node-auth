"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadAuthUser = loadAuthUser;
const token_1 = require("../lib/token");
const user_model_1 = require("../models/user.model");
async function loadAuthUser(req) {
    var _a;
    const authHeader = req.headers.authorization;
    const tokenFromHeader = (authHeader === null || authHeader === void 0 ? void 0 : authHeader.startsWith("Bearer "))
        ? authHeader.split(" ")[1]
        : undefined;
    const tokenFromCookie = (_a = req.cookies) === null || _a === void 0 ? void 0 : _a.accessToken;
    const token = tokenFromHeader || tokenFromCookie;
    if (!token) {
        return null;
    }
    try {
        const payload = (0, token_1.verifyAccessToken)(token);
        const user = await user_model_1.User.findById(payload.sub);
        if (!user || user.tokenVersion !== payload.tokenVersion) {
            return null;
        }
        return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            isEmailVerified: user.isEmailVerified,
        };
    }
    catch (err) {
        return null;
    }
}
async function requireAuth(req, res, next) {
    const authUser = await loadAuthUser(req);
    if (!authUser) {
        return res
            .status(401)
            .json({ message: "Please log in to continue." });
    }
    const authReq = req;
    authReq.user = authUser;
    next();
}
exports.default = requireAuth;
