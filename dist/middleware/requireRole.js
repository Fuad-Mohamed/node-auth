"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
function requireRole(role) {
    return (req, res, next) => {
        const authReq = req;
        const authUser = authReq.user;
        if (!authUser) {
            return res.status(401).json({
                message: "Please log in to continue.",
            });
        }
        if (authUser.role !== role) {
            return res
                .status(403)
                .json({ message: "You do not have permission to access this page." });
        }
        next();
    };
}
exports.default = requireRole;
