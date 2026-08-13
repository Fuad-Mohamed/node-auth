import { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../lib/token";
import { User } from "../models/user.model";

async function loadAuthUser(req: Request) {
  const authHeader = req.headers.authorization;
  const tokenFromHeader = authHeader?.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : undefined;
  const tokenFromCookie = req.cookies?.accessToken as string | undefined;
  const token = tokenFromHeader || tokenFromCookie;

  if (!token) {
    return null;
  }

  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub);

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
  } catch (err) {
    return null;
  }
}

async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authUser = await loadAuthUser(req);

  if (!authUser) {
    return res.status(401).json({ message: "Please log in to continue." });
  }

  const authReq = req as any;
  authReq.user = authUser;

  next();
}

export { loadAuthUser };
export default requireAuth;
