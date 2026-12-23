import { z } from "zod";

export const createAccountSchema = z.object({
    currency: z.string()
        .length(3)
        .transform((value) => value.toUpperCase())
        .default("INR"),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;