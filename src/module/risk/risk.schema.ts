import { z } from "zod";

export const pendingRiskSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10)
})

export const approveRiskSchema = z.object({
    transferId: z.string().uuid("Invalid transfer ID")
})

export const rejectRiskSchema = z.object({
    transferId: z.string().uuid("Invalid transfer ID"),
    reason: z.string()
        .trim()
        .min(3, "Rejection reason must be at least 3 characters")
        .max(500, "Rejection reason cannot exceed 500 characters")
});