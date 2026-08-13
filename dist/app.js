"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const path_1 = __importDefault(require("path"));
const express_ejs_layouts_1 = __importDefault(require("express-ejs-layouts"));
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const user_routes_1 = __importDefault(require("./routes/user.routes"));
const admin_routes_1 = __importDefault(require("./routes/admin.routes"));
const requireAuth_1 = require("./middleware/requireAuth");
const requireAuth_2 = __importDefault(require("./middleware/requireAuth"));
const requireRole_1 = __importDefault(require("./middleware/requireRole"));
const app = (0, express_1.default)();
app.set("trust proxy", 1);
app.set("view engine", "ejs");
app.set("views", path_1.default.join(__dirname, "../views"));
app.use(express_ejs_layouts_1.default);
app.set("layout", "layouts/main");
app.use(express_1.default.json());
app.use(express_1.default.urlencoded({ extended: true }));
app.use((0, cookie_parser_1.default)());
app.use("/public", express_1.default.static(path_1.default.join(__dirname, "../public")));
app.use(async (req, res, next) => {
    const authUser = await (0, requireAuth_1.loadAuthUser)(req);
    res.locals.user = authUser || null;
    req.user = authUser || null;
    next();
});
app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});
app.get("/", (_req, res) => {
    res.render("index", {
        title: "Advanced Auth",
    });
});
app.get("/login", (req, res) => {
    if (res.locals.user) {
        return res.redirect(res.locals.user.role === "admin" ? "/admin" : "/dashboard");
    }
    res.render("auth/login", {
        title: "Login",
        message: req.query.message || null,
    });
});
app.get("/register", (req, res) => {
    if (res.locals.user) {
        return res.redirect(res.locals.user.role === "admin" ? "/admin" : "/dashboard");
    }
    res.render("auth/register", {
        title: "Create account",
        message: req.query.message || null,
    });
});
app.get("/forgot-password", (_req, res) => {
    res.render("auth/forgot-password", {
        title: "Forgot password",
    });
});
app.get("/reset-password", (_req, res) => {
    res.render("auth/reset-password", {
        title: "Reset password",
    });
});
app.get("/verify-email", (_req, res) => {
    res.render("auth/verify-email", {
        title: "Verify email",
    });
});
app.get("/dashboard", requireAuth_2.default, (_req, res) => {
    res.render("user/dashboard", {
        title: "Dashboard",
    });
});
app.get("/profile", requireAuth_2.default, (_req, res) => {
    res.render("user/profile", {
        title: "Profile",
    });
});
app.get("/admin", requireAuth_2.default, (0, requireRole_1.default)("admin"), (_req, res) => {
    res.render("admin/dashboard", {
        title: "Admin dashboard",
    });
});
app.get("/logout", (_req, res) => {
    res.clearCookie("accessToken", { path: "/" });
    res.clearCookie("refreshToken", { path: "/" });
    res.redirect("/login?message=You+have+been+logged+out");
});
app.use("/auth", auth_routes_1.default);
app.use("/user", user_routes_1.default);
app.use("/admin", admin_routes_1.default);
app.use((_req, res) => {
    res.status(404).render("errors/404", {
        title: "Page not found",
    });
});
app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).render("errors/500", {
        title: "Server error",
    });
});
exports.default = app;
