import type {
    Request,
    Response,
    NextFunction
} from "express";
import { createTransferSchema } from "./transfer.schema.js";
import { executeTransfer } from "./transfer.service.js";
import { ApiError } from "../../utils/app-error.js";

export async function createTransferController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        if (!req.userId) {
            throw new ApiError(   401,  "Unauthorized" )
        }
        const parsed = createTransferSchema.safeParse(
            req.body
        )
        if (!parsed.success) {
            throw new ApiError(
                400,
                parsed.error.issues[0]?.message ?? "Invalid request"
            );
        }
        const transfer = await executeTransfer(
            req.userId,
            parsed.data
        )

        return res.status(201).json({
            success: true,
            message: "Transfer completed successfully",
            data: transfer
        });

    } catch (error) {
        next(error);
    }
}