import type { Request, Response, NextFunction } from "express";
import { pendingRiskSchema } from "./risk.schema";
import { getPendingRiskService } from "./risk.service";
import { ApiError } from "../../utils/app-error";
import { approveRiskSchema } from "./risk.schema";
import { approveRiskAssessment } from "./risk.service";
import { rejectRiskSchema } from "./risk.schema";
import { rejectRiskAssessment } from "./risk.service";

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


export async function approveRiskController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        if (!req.userId) {
            throw new ApiError(401, "Authentication required");
        }
        const parsed = approveRiskSchema.safeParse({
            transferId: req.params.transferId
        });
        if (!parsed.success) {
            throw new ApiError(400, "Invalid transfer ID");
        }

        const result = await approveRiskAssessment(
            parsed.data.transferId,
            req.userId
        );

        res.status(200).json({
            success: true,
            message: "Transfer approved successfully",
            data: result
        });
    } catch (error) {
        next(error);
    }
}

export async function rejectRiskController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        if (!req.userId) {
            throw new ApiError(401, "Authentication required");
        }

        const parsed = rejectRiskSchema.safeParse({
            transferId: req.params.transferId,
            reason: req.body?.reason
        });

        if (!parsed.success) {
            throw new ApiError(400, "Invalid rejection details");
        }

        const result = await rejectRiskAssessment(
            parsed.data.transferId,
            req.userId,
            parsed.data.reason
        );

        res.status(200).json({
            success: true,
            message: "Transfer rejected successfully",
            data: result
        });
    } catch (error) {
        next(error);
    }
}