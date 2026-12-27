import { TransferRequest } from "./transfer.types.js";
import { createHash } from "node:crypto"

export function generateRequestHash(input: TransferRequest): string {
    const payload = JSON.stringify({
        fromAccountId: input.fromAccountId,
        toAccountId: input.toAccountId,
        amount: input.amount,
        currency: input.currency
    });

    return createHash("sha256").update(payload).digest("hex");
}