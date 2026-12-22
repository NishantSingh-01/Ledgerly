import type { Request, Response } from "express";
import { registerSchema } from "./auth.schema.js";
import { registerUser } from "./auth.service.js";

export async function register( req: Request,res: Response) {
    try {
        const validation = registerSchema.safeParse(req.body);

        if (!validation.success) {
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
            data: {
                user,
            },
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            message: "Internal server error",
        });
    }
}