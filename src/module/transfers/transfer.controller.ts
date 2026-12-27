import type {
    Request,
    Response,
    NextFunction
} from "express";
import { createTransferSchema, getTransferSchema, listTransfersSchema, reverseTransferSchema } from "./transfer.schema.js";
import { executeTransfer, listTransfersService, ReverseTransferService } from "./transfer.service.js";
import { ApiError } from "../../utils/app-error.js";
import { getTransferById } from "./transfer.repository.js";

export async function createTransferController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {

        const idempotencyKey = req.headers["idempotency-key"];
        if (
            typeof idempotencyKey !== "string" ||
            idempotencyKey.trim().length === 0 ||
            idempotencyKey.length > 255
        ) {
            throw new ApiError(
                400,
                "Valid Idempotency-Key header is required"
            );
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
        if (!req.userId) {
            throw new ApiError(401, "Unauthorized")
        }

        const transfer = await executeTransfer(
            req.userId,
            parsed.data,
            idempotencyKey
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

export async function getTransferByIdController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const validation = getTransferSchema.safeParse(req.params);

        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid transfer ID",
                errors: validation.error.flatten()
            });
            return;
        }

        if (!req.userId) {
            res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
            return;
        }

        const transfer = await getTransferById(
            validation.data.id,
            req.userId
        );

        res.status(200).json({
            success: true,
            data: transfer
        });

    } catch (error) {
        next(error);
    }
}

export async function listTransfersController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const validation = listTransfersSchema.safeParse(req.query);

        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid pagination parameters",
                errors: validation.error.flatten()
            });
            return;
        }

        if (!req.userId) {
            res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
            return;
        }

        const { page, limit } = validation.data;

        const result = await listTransfersService(
            req.userId,
            page,
            limit
        );

        res.status(200).json({
            success: true,
            data: result.transfers,
            pagination: result.pagination
        });

    } catch (error) {
        next(error);
    }
}

export async function reverseTransferController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const validation = reverseTransferSchema.safeParse(req.params);

        if (!validation.success) {
            res.status(400).json({
                success: false,
                message: "Invalid transfer ID",
                errors: validation.error.flatten()
            });
            return;
        }

        if (!req.userId) {
            res.status(401).json({
                success: false,
                message: "Unauthorized"
            });
            return;
        }

        const reversal = await ReverseTransferService(
            validation.data.id,
            req.userId
        );

        res.status(200).json({
            success: true,
            message: "Transfer reversed successfully",
            data: reversal
        });

    } catch (error) {
        next(error);
    }
}