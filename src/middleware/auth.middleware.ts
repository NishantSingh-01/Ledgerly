import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { ApiError } from "../utils/app-error";

export function authMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith("Bearer ")) {
            throw new ApiError(401, "Authentication token missing");
        }

        const token = authHeader.split(" ")[1];

        const secret = process.env.JWT_ACCESS_SECRET;
        if (!secret) throw new Error("JWT_ACCESS_SECRET is not configured");

        const decoded = jwt.verify(token, secret, {
            algorithms: ["HS256"],
        });

        if (typeof decoded === "string" || typeof decoded.sub !== "string") {
            throw new ApiError(401, "Invalid authentication token");
        }

        req.userId = decoded.sub;

        next();
    } catch (error) {
        if (error instanceof ApiError) return next(error);

        if (
            error instanceof jwt.TokenExpiredError ||
            error instanceof jwt.JsonWebTokenError ||
            error instanceof jwt.NotBeforeError
        ) {
            return next(new ApiError(401, "Invalid or expired token"));
        }

        next(error);
    }
}