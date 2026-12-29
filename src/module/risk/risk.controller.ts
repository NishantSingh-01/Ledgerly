import type { Request, Response, NextFunction } from "express";
import { pendingRiskSchema } from "./risk.schema";
import { getPendingRiskService } from "./risk.service";
import { ApiError } from "../../utils/app-error";

export async function getPendingRiskController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const parsed = pendingRiskSchema.safeParse(req.query);
        if (!parsed.success) {
            throw new ApiError(400, "Invalid pagination parameters");
        }

        const result = await getPendingRiskService(
            parsed.data.page,
            parsed.data.limit
        );

        res.status(200).json({
            message:"Pending Risk Assesment Found ", 
            success: true,
            ...result
        });
    } catch (error) {
        next(error);
    }
}