import type { Request, Response, NextFunction } from "express";
import { pool } from "../config/database.js";
import { ApiError } from "../utils/app-error.js";

export async function requireRiskReviewer(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        if (!req.userId) {
            throw new ApiError(401, "Authentication required");
        }

        const result = await pool.query<{ role: string }>(
            `
            SELECT role
            FROM users
            WHERE id = $1
            `,
            [req.userId]
        );
        const user = result.rows[0];
        if (!user) {
            throw new ApiError(401, "User not found");
        }

        if (!["reviewer", "admin"].includes(user.role)) {
            throw new ApiError(
                403,
                "You are not authorized to review risk assessments"
            );
        }

        next();
    } catch (error) {
        next(error);
    }
}