import { z } from "zod";

export const createTransferSchema = z.object({
    fromAccountId: z.string().uuid(),

    toAccountId: z.string().uuid(),

    amount: z
        .number()
        .int()
        .positive(),

    currency: z
        .string()
        .length(3)
        .toUpperCase()
        .default("INR"),
})
export const getTransferSchema = z.object({
    id: z.string().uuid("Invalid transfer ID")
})
export const listTransfersSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10)
})

export const reverseTransferSchema = z.object({
    id: z.string().uuid("Invalid transfer ID")
})

export type CreateGetTraferInput = z.infer<typeof getTransferSchema>
export type CreateTransferInput = z.infer<typeof createTransferSchema>
export type ListTransferInput = z.infer<typeof listTransfersSchema>
export type ReversalTransferInput = z.infer<typeof reverseTransferSchema>

