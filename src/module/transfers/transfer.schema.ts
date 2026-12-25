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
});

export type CreateTransferInput = z.infer<
    typeof createTransferSchema
>;