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

export type CreateGetTraferInput = z.infer<typeof getTransferSchema>
export type CreateTransferInput = z.infer<typeof createTransferSchema>

