import type { Request, Response } from "express";
import { ApiError } from "../../utils/app-error.js";
import { listAuditLogsSchema } from "./audit.schema.js";
import { listAuditLogsService } from "./audit.service.js";

export async function listAuditLogsController(
    req: Request,
    res: Response
) {
    if (!req.userId) {
        throw new ApiError(401, "Unauthorized")
    }

    const parsed = listAuditLogsSchema.safeParse(req.query)
    if (!parsed.success) {
        throw new ApiError(400, "Invalid pagination parameters")
    }

    const result = await listAuditLogsService(
        req.userId,
        parsed.data.page,
        parsed.data.limit
    )
    res.status(200).json({
        success: true,
        ...result
    })
}