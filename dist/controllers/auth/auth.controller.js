"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerHandler = registerHandler;
exports.verifyEmailHandler = verifyEmailHandler;
exports.loginHandler = loginHandler;
exports.refreshHandler = refreshHandler;
exports.logoutHandler = logoutHandler;
exports.forgotPasswordHandler = forgotPasswordHandler;
exports.resetPasswordHandler = resetPasswordHandler;
exports.googleAuthStartHandler = googleAuthStartHandler;
exports.googleAuthCallbackHandler = googleAuthCallbackHandler;
exports.twoFASetuphandler = twoFASetuphandler;
exports.twoFAVerifyHandler = twoFAVerifyHandler;
const auth_schema_1 = require("./auth.schema");
const user_model_1 = require("../../models/user.model");
const hash_1 = require("../../lib/hash");
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const email_1 = require("../../lib/email");
const token_1 = require("../../lib/token");
const crypto_1 = __importDefault(require("crypto"));
const google_auth_library_1 = require("google-auth-library");
const otplib_1 = require("otplib");
function getAppUrl() {
    return process.env.APP_URL || `http://localhost:${process.env.PORT}`;
}
function setAuthCookies(res, accessToken, refreshToken) {
    const isProd = process.env.NODE_ENV === "production";
    res.cookie("accessToken", accessToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        maxAge: 30 * 60 * 1000,
    });
    res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        secure: isProd,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
    });
}
function getGoogleClient() {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI;
    if (!clientId || !clientSecret) {
        throw new Error("Google client id and secret both are missing");
    }
    return new google_auth_library_1.OAuth2Client({
        clientId,
        clientSecret,
        redirectUri,
    });
}
function formatFriendlyValidationErrors(error) {
    var _a;
    return ((_a = error === null || error === void 0 ? void 0 : error.issues) !== null && _a !== void 0 ? _a : []).map((issue) => {
        var _a, _b;
        const field = String((_b = (_a = issue.path) === null || _a === void 0 ? void 0 : _a[0]) !== null && _b !== void 0 ? _b : "field");
        if (field === "email") {
            return "Please enter a valid email address.";
        }
        if (field === "password") {
            return "Password must be at least 6 characters long.";
        }
        if (field === "name") {
            return "Name must be at least 3 characters long.";
        }
        return issue.message || "Please check this field and try again.";
    });
}
async function registerHandler(req, res) {
    try {
        const result = auth_schema_1.registerSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Please check your details and try again.",
                errors: formatFriendlyValidationErrors(result.error),
            });
        }
        const { name, email, password } = result.data;
        const normalizedEmail = email.toLowerCase().trim();
        const existingUser = await user_model_1.User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(409).json({
                message: "This email is already registered. Please use another email or sign in.",
            });
        }
        const passwordHash = await (0, hash_1.hashPassword)(password);
        const newlyCreatedUser = await user_model_1.User.create({
            email: normalizedEmail,
            passwordHash,
            role: "user",
            isEmailVerified: false,
            twoFactorEnabled: false,
            name,
        });
        // email verification part
        const verifyToken = jsonwebtoken_1.default.sign({
            sub: newlyCreatedUser.id,
        }, process.env.JWT_ACCESS_SECRET, {
            expiresIn: "1d",
        });
        const verifyUrl = `${getAppUrl()}/auth/verify-email?token=${verifyToken}`;
        await (0, email_1.sendEmail)(newlyCreatedUser.email, "Verify your email", `<p>please verify your emal by clicking this link:</p>
        <p><a href="${verifyUrl}">${verifyUrl}</a></p>
        `);
        if (req.accepts("html")) {
            return res.redirect("/login?message=Registration successful. Please verify your email.");
        }
        return res.status(201).json({
            message: "User registered",
            user: {
                id: newlyCreatedUser.id,
                email: newlyCreatedUser.email,
                role: newlyCreatedUser.role,
                isEmailVerified: newlyCreatedUser.isEmailVerified,
            },
        });
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
async function verifyEmailHandler(req, res) {
    const token = req.query.token;
    if (!token) {
        return res.status(400).json({
            message: "Your verification link is missing or invalid. Please request a new one.",
        });
    }
    try {
        const payload = jsonwebtoken_1.default.verify(token, process.env.JWT_ACCESS_SECRET);
        const user = await user_model_1.User.findById(payload.sub);
        if (!user) {
            return res.status(400).json({
                message: "We could not find this account. Please sign up again.",
            });
        }
        if (user.isEmailVerified) {
            return res.json({ message: "Your email is already verified." });
        }
        user.isEmailVerified = true;
        await user.save();
        return res.json({
            message: "Your email has been verified successfully. You can log in now.",
        });
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
async function loginHandler(req, res) {
    try {
        const result = auth_schema_1.loginSchema.safeParse(req.body);
        if (!result.success) {
            return res.status(400).json({
                message: "Please check your email and password and try again.",
                errors: formatFriendlyValidationErrors(result.error),
            });
        }
        const { email, password, twoFactorCode } = result.data;
        const normalizedEmail = email.toLowerCase().trim();
        const user = await user_model_1.User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(400).json({
                message: "We couldn't find an account with those details. Please check your email and password.",
            });
        }
        const ok = await (0, hash_1.checkPassword)(password, user.passwordHash);
        if (!ok) {
            return res
                .status(400)
                .json({ message: "Incorrect password. Please try again." });
        }
        if (!user.isEmailVerified) {
            return res
                .status(403)
                .json({
                message: "Please verify your email address before signing in.",
            });
        }
        if (user.twoFactorEnabled) {
            if (!twoFactorCode || typeof twoFactorCode !== "string") {
                return res.status(400).json({
                    message: "Please enter the 6-digit code from your authenticator app.",
                });
            }
            if (!user.twoFactorSecret) {
                return res.status(400).json({
                    message: "Two-factor authentication is not set up correctly for this account.",
                });
            }
            //  verify the code using otpLib
            const isValidCode = otplib_1.authenticator.check(twoFactorCode, user.twoFactorSecret);
            if (!isValidCode) {
                return res.status(400).json({
                    message: "The two-factor code is incorrect. Please try again.",
                });
            }
        }
        const accessToken = (0, token_1.createAccessToken)(user.id, user.role, user.tokenVersion);
        const refreshToken = (0, token_1.createRefreshToken)(user.id, user.tokenVersion);
        setAuthCookies(res, accessToken, refreshToken);
        if (req.accepts("html")) {
            return res.redirect(user.role === "admin" ? "/admin" : "/dashboard");
        }
        return res.status(200).json({
            message: "Login successfully done",
            accessToken,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                isEmailVerified: user.isEmailVerified,
                twoFactorEnabled: user.twoFactorEnabled,
            },
        });
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
async function refreshHandler(req, res) {
    var _a;
    try {
        const token = (_a = req.cookies) === null || _a === void 0 ? void 0 : _a.refreshToken;
        if (!token) {
            return res.status(401).json({
                message: "Your session has expired. Please log in again.",
            });
        }
        const payload = (0, token_1.verifyRefreshToken)(token);
        const user = await user_model_1.User.findById(payload.sub);
        if (!user) {
            return res
                .status(401)
                .json({
                message: "We could not find your account. Please log in again.",
            });
        }
        if (user.tokenVersion !== payload.tokenVersion) {
            return res
                .status(401)
                .json({
                message: "Your session is no longer valid. Please sign in again.",
            });
        }
        const newAccessToken = (0, token_1.createAccessToken)(user.id, user.role, user.tokenVersion);
        const newRefreshToken = (0, token_1.createRefreshToken)(user.id, user.tokenVersion);
        setAuthCookies(res, newAccessToken, newRefreshToken);
        return res.status(200).json({
            message: "Token refreshed",
            accessToken: newAccessToken,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                isEmailVerified: user.isEmailVerified,
                twoFactorEnabled: user.twoFactorEnabled,
            },
        });
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
async function logoutHandler(_req, res) {
    res.clearCookie("accessToken", { path: "/" });
    res.clearCookie("refreshToken", { path: "/" });
    if (_req.accepts("html")) {
        return res.redirect("/login?message=You+have+been+logged+out");
    }
    return res.status(200).json({
        message: "Logged out",
    });
}
async function forgotPasswordHandler(req, res) {
    const { email } = req.body;
    if (!email) {
        return res
            .status(400)
            .json({ message: "Please enter your email address." });
    }
    const normalizedEmail = email.toLowerCase().trim();
    try {
        const user = await user_model_1.User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.json({
                message: "If an account with this email exists, we will send you a reset link",
            });
        }
        const rawToken = crypto_1.default.randomBytes(32).toString("hex");
        const tokenHash = crypto_1.default
            .createHash("sha256")
            .update(rawToken)
            .digest("hex");
        user.resetPasswordToken = tokenHash;
        user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
        await user.save();
        const resetUrl = `${getAppUrl()}/auth/reset-password?token=${rawToken}`;
        await (0, email_1.sendEmail)(user.email, "Reset your password", `
        <p>You requested password reset.Click on the below link to reset the password</p>
        <p><a href="${resetUrl}">${resetUrl}</a></p>
        `);
        return res.json({
            message: "If an account with this email exists, we will send you a reset link",
        });
    }
    catch (e) {
        console.log(e);
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
async function resetPasswordHandler(req, res) {
    const { token, password } = req.body;
    if (!token) {
        return res.status(400).json({
            message: "Your password reset link is missing or invalid. Please request a new one.",
        });
    }
    if (!password || password.length < 6) {
        return res
            .status(400)
            .json({ message: "Password must be at least 6 characters long." });
    }
    try {
        const tokenHash = crypto_1.default.createHash("sha256").update(token).digest("hex");
        const user = await user_model_1.User.findOne({
            resetPasswordToken: tokenHash,
            resetPasswordExpires: { $gt: new Date() }, // expiry must be in future
        });
        if (!user) {
            return res.status(400).json({
                message: "This password reset link is invalid or has expired. Please request a new one.",
            });
        }
        const newPasswordHash = await (0, hash_1.hashPassword)(password);
        user.passwordHash = newPasswordHash;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        user.tokenVersion = user.tokenVersion + 1;
        await user.save();
        return res.json({
            message: "Your password has been reset successfully.",
        });
    }
    catch (err) {
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
async function googleAuthStartHandler(_req, res) {
    try {
        const client = getGoogleClient();
        const url = client.generateAuthUrl({
            access_type: "offline",
            prompt: "consent",
            scope: ["openid", "email", "profile"],
        });
        return res.redirect(url);
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
async function googleAuthCallbackHandler(req, res) {
    const code = req.query.code;
    if (!code) {
        return res.status(400).json({
            message: "Google sign-in could not complete. Please try again.",
        });
    }
    try {
        const client = getGoogleClient();
        const { tokens } = await client.getToken(code);
        if (!tokens.id_token) {
            return res.status(400).json({
                message: "Google sign-in did not return a valid session. Please try again.",
            });
        }
        //verify id tokena and read the user info from it
        const ticket = await client.verifyIdToken({
            idToken: tokens.id_token,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        const email = payload === null || payload === void 0 ? void 0 : payload.email;
        const emailVerified = payload === null || payload === void 0 ? void 0 : payload.email_verified;
        if (!email || !emailVerified) {
            return res.status(400).json({
                message: "Google sign-in requires a verified email address.",
            });
        }
        const normalizedEmail = email.toLowerCase().trim();
        let user = await user_model_1.User.findOne({ email: normalizedEmail });
        if (!user) {
            const randomPassword = crypto_1.default.randomBytes(16).toString("hex");
            const passwordHash = await (0, hash_1.hashPassword)(randomPassword);
            user = await user_model_1.User.create({
                email: normalizedEmail,
                passwordHash,
                role: "user",
                isEmailVerified: true,
                twoFactorEnabled: false,
            });
        }
        else {
            if (!user.isEmailVerified) {
                user.isEmailVerified = true;
                await user.save();
            }
        }
        const accessToken = (0, token_1.createAccessToken)(user.id, user.role, user.tokenVersion);
        const refreshToken = (0, token_1.createRefreshToken)(user.id, user.tokenVersion);
        setAuthCookies(res, accessToken, refreshToken);
        if (req.accepts("html")) {
            return res.redirect(user.role === "admin" ? "/admin" : "/dashboard");
        }
        return res.json({
            message: "Google login successfully",
            accessToken,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                isEmailVerified: user.isEmailVerified,
            },
        });
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
async function twoFASetuphandler(req, res) {
    const authReq = req;
    const authUser = authReq.user;
    if (!authUser) {
        return res.status(401).json({
            message: "Please log in to continue.",
        });
    }
    try {
        const user = await user_model_1.User.findById(authUser.id);
        if (!user) {
            return res.status(404).json({
                message: "We could not find your account. Please log in again.",
            });
        }
        const secret = otplib_1.authenticator.generateSecret();
        const issuer = "NodeAdvancedAuthApp";
        const otpAuthUrl = otplib_1.authenticator.keyuri(user.email, issuer, secret);
        user.twoFactorSecret = secret;
        user.twoFactorEnabled = false;
        await user.save();
        return res.json({
            message: "2FA setup is done",
            otpAuthUrl,
            secret,
        });
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
async function twoFAVerifyHandler(req, res) {
    const authReq = req;
    const authUser = authReq.user;
    if (!authUser) {
        return res.status(401).json({
            message: "Please log in to continue.",
        });
    }
    const { code } = req.body;
    if (!code) {
        return res.status(400).json({
            message: "Please enter the 6-digit code from your authenticator app.",
        });
    }
    try {
        const user = await user_model_1.User.findById(authUser.id);
        if (!user) {
            return res.status(404).json({
                message: "We could not find your account. Please log in again.",
            });
        }
        if (!user.twoFactorSecret) {
            return res.status(400).json({
                message: "Two-factor authentication has not been set up for this account yet.",
            });
        }
        const isValid = otplib_1.authenticator.check(code, user.twoFactorSecret);
        if (!isValid) {
            return res.status(400).json({
                message: "The two-factor code is incorrect. Please try again.",
            });
        }
        user.twoFactorEnabled = true;
        await user.save();
        return res.json({
            message: "2FA enabled successfully",
            twoFactorEnabled: true,
        });
    }
    catch (err) {
        console.log(err);
        return res.status(500).json({
            message: "Something went wrong. Please try again in a moment.",
        });
    }
}
