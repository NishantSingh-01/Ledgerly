import type { NextFunction, Request, Response } from "express";
import { loginSchema, registerSchema } from "./auth.schema.js";
import { getCurrentUser, loginUser, registerUser } from "./auth.service.js";
import { ApiError } from "../../utils/app-error.js";
import { logger } from "../../config/logger.js";

export async function register(req: Request, res: Response, next: NextFunction) {
    try {
        const validation = registerSchema.safeParse(req.body);

        if (!validation.success) {
            logger.warn(
                { requestId: req.id, errors: validation.error.flatten() },
                "Register validation failed"
            );
            return res.status(400).json({
                success: false,
                message: "Invalid input",
                errors: validation.error.flatten(),
            });
        }

        const user = await registerUser(validation.data);

        return res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: { user },
        });
    } catch (error) {
        return next(error);
    }
}

export async function login(req: Request, res: Response, next: NextFunction) {
    try {
        const validation = loginSchema.safeParse(req.body);

        if (!validation.success) {
            logger.warn(
                { requestId: req.id, errors: validation.error.flatten() },
                "Login validation failed"
            );
            return res.status(400).json({
                success: false,
                message: "Invalid input",
                errors: validation.error.flatten(),
            });
        }

        const result = await loginUser(validation.data);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: result,
        });
    } catch (error) {
        return next(error);
    }
}

export async function Getme(req: Request, res: Response, next: NextFunction) {
    try {
        const userId = req.userId;
        if (!userId) {
            logger.warn({ requestId: req.id }, "Getme failed: unauthorized");
            throw new ApiError(401, "Unauthorized");
        }

        const userInfo = await getCurrentUser(userId);

        return res.status(200).json({
            success: true,
            message: "User fetched successfully",
            data: { userInfo },
        });
    } catch (error) {
        return next(error);
    }
}