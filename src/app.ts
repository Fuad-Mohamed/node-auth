import express from "express";
import cookieParser from "cookie-parser";
import path from "path";
import ejsLayouts from "express-ejs-layouts";
import authRouter from "./routes/auth.routes";
import userRouter from "./routes/user.routes";
import adminRouter from "./routes/admin.routes";
import { loadAuthUser } from "./middleware/requireAuth";
import requireAuth from "./middleware/requireAuth";
import requireRole from "./middleware/requireRole";

const app = express();

app.set("trust proxy", 1);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "../views"));
app.use(ejsLayouts);
app.set("layout", "layouts/main");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use("/public", express.static(path.join(__dirname, "../public")));

app.use(async (req, res, next) => {
  const authUser = await loadAuthUser(req);
  res.locals.user = authUser || null;
  (req as any).user = authUser || null;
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
    return res.redirect(
      res.locals.user.role === "admin" ? "/admin" : "/dashboard",
    );
  }

  res.render("auth/login", {
    title: "Login",
    message: req.query.message || null,
  });
});

app.get("/register", (req, res) => {
  if (res.locals.user) {
    return res.redirect(
      res.locals.user.role === "admin" ? "/admin" : "/dashboard",
    );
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

app.get("/dashboard", requireAuth, (_req, res) => {
  res.render("user/dashboard", {
    title: "Dashboard",
  });
});

app.get("/profile", requireAuth, (_req, res) => {
  res.render("user/profile", {
    title: "Profile",
  });
});

app.get("/admin", requireAuth, requireRole("admin"), (_req, res) => {
  res.render("admin/dashboard", {
    title: "Admin dashboard",
  });
});

app.get("/logout", (_req, res) => {
  res.clearCookie("accessToken", { path: "/" });
  res.clearCookie("refreshToken", { path: "/" });
  res.redirect("/login?message=You+have+been+logged+out");
});

app.use("/auth", authRouter);
app.use("/user", userRouter);
app.use("/admin", adminRouter);

app.use((_req, res) => {
  res.status(404).render("errors/404", {
    title: "Page not found",
  });
});

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error(err);
    res.status(500).render("errors/500", {
      title: "Server error",
    });
  },
);

export default app;
