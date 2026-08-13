import { NextFunction, Request, Response } from "express";

function requireRole(role: "user" | "admin") {
  return (req: Request, res: Response, next: NextFunction) => {
    const authReq = req as any;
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

export default requireRole;
