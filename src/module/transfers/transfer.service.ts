import type { CreateTransferInput } from "./transfer.schema.js";
import { createReversalTransfer, findReversalByOriginalId, findTransferForUpdate, findTransfersByUser, markOriginalTransferReversed } from "./transfer.repository";
import {
    lockAccounts,
    getAccountBalance,
    createTransfer,
    createLedgerEntry,
    markTransferPosted,
    getTransferById
} from "./transfer.repository.js";
import { ApiError } from "../../utils/app-error.js";
import { pool } from "../../config/database.js";
import { generateRequestHash } from "./idempotency.util.js";
import { reserveIdempotencyKey, linkIdempotencyToTransfer } from "./idempotency.repository.js";
import { findTransferByIdWithClient } from "./transfer.repository.js";
import { createAuditLog } from "../audit/audit.repository.js";
import { calculateRisk } from "../risk/risk.engine.js";
import { createRiskAssessment } from "../risk/risk.repository.js";
import { markTransferFailed } from "./transfer.repository.js";
import { getAvailableBalance } from "../account/account.repository.js";
import { createAccountHold } from "../account-hold/account-hold.repository.js";



export async function executeTransfer(
    userId: string,
    input: CreateTransferInput,
    idempotencyKey: string
) {
    const { fromAccountId, toAccountId, amount, currency } = input;

    if (fromAccountId === toAccountId) {
        throw new ApiError(
            400,
            "Cannot transfer to the same account"
        );
    }

    const client = await pool.connect();

    let transactionStarted = false;

    try {
        await client.query("BEGIN");
        transactionStarted = true

        const requestHash = generateRequestHash(input);
        const idempotency = await reserveIdempotencyKey(
            client,
            userId,
            idempotencyKey,
            requestHash
        )
        if (!idempotency.created) {
            if (idempotency.record.request_hash !== requestHash) {
                throw new ApiError(
                    409,
                    "Idempotency key already used with a different request"
                );
            }
            if (!idempotency.record.transfer_id) {
                throw new ApiError(
                    409,
                    "Idempotency request has no associated transfer"
                );
            }
            const existingTransfer = await findTransferByIdWithClient(
                client,
                idempotency.record.transfer_id,
                userId
            );
            if (!existingTransfer) {
                throw new ApiError(
                    404,
                    "Previously created transfer not found"
                );
            }
            await client.query("COMMIT");
            return existingTransfer;
        }


        const accounts = await lockAccounts(
            client,
            [fromAccountId, toAccountId]
        )

        // 
        const sender = accounts.find(
            account => account.id === fromAccountId
        );

        const receiver = accounts.find(
            account => account.id === toAccountId
        );

        if (!sender || sender.user_id !== userId) {
            throw new ApiError(
                404,
                "Sender account not found"
            );
        }

        if (!receiver) {
            throw new ApiError(
                404,
                "Receiver account not found"
            );
        }

        if (
            !["USER", "MERCHANT"].includes(sender.account_type) ||
            !["USER", "MERCHANT"].includes(receiver.account_type)
        ) {
            throw new ApiError(
                400,
                "Invalid account type"
            );
        }

        if (
            sender.currency.trim() !== currency ||
            receiver.currency.trim() !== currency
        ) {
            throw new ApiError(
                400,
                "Currency mismatch"
            );
        }

        const transferAmount = BigInt(amount);


        const balance = await getAvailableBalance(
            client,
            fromAccountId
        );

        if (balance < transferAmount) {
            throw new ApiError(
                400,
                "Insufficient balance"
            );
        }

        const transfer = await createTransfer(
            client,
            fromAccountId,
            toAccountId,
            transferAmount.toString(),
            currency
        );

        // risk Engine
        const riskAssessment = calculateRisk({
            amount: input.amount,
            currency: input.currency
        });
        await createRiskAssessment(client, transfer.id, riskAssessment)

        if (riskAssessment.decision === "BLOCK") {
            const failedTransfer = await markTransferFailed(
                client,
                transfer.id
            )
            if (!failedTransfer) {
                throw new ApiError(500, "Unable to mark transfer as FAILED");
            }
            await linkIdempotencyToTransfer(
                client,
                idempotency.record.id,
                transfer.id
            );
            await createAuditLog(client, {
                userId,
                action: "TRANSFER_BLOCKED_BY_RISK",
                entityType: "TRANSFER",
                entityId: transfer.id,
                metadata: {
                    riskScore: riskAssessment.riskScore,
                    riskDecision: riskAssessment.decision,
                    riskFactors: riskAssessment.riskFactors,
                    amount: input.amount,
                    currency: input.currency
                }
            })

            await client.query("COMMIT");

            return {
                transferId: transfer.id,
                status: "FAILED",
                riskDecision: "BLOCK",
                riskScore: riskAssessment.riskScore,
                message: "Transfer blocked by risk assessment"
            };
        }
        if (riskAssessment.decision === "REVIEW") {

            const hold = await createAccountHold(
                client,
                transfer.id,
                input.fromAccountId,
                input.amount
            );

            await linkIdempotencyToTransfer(
                client,
                idempotency.record.id,
                transfer.id
            );
            await createAuditLog(client, {
                userId,
                action: "TRANSFER_SENT_FOR_REVIEW",
                entityType: "TRANSFER",
                entityId: transfer.id,
                metadata: {
                    riskScore: riskAssessment.riskScore,
                    riskFactors: riskAssessment.riskFactors,
                    holdId: hold.id,
                    amount: input.amount,
                    currency: input.currency
                }
            })
            await client.query("COMMIT");

            return {
                transferId: transfer.id,
                status: "PENDING",
                riskDecision: "REVIEW",
                riskScore: riskAssessment.riskScore,
                message: "Transfer is awaiting manual review"
            };
        }


        //ledger creating
        await createLedgerEntry(
            client,
            transfer.id,
            fromAccountId,
            "DEBIT",
            transferAmount.toString(),
            1
        );

        await createLedgerEntry(
            client,
            transfer.id,
            toAccountId,
            "CREDIT",
            transferAmount.toString(),
            2
        );

        const postedTransfer = await markTransferPosted(
            client,
            transfer.id
        )
        if (!postedTransfer) {
            throw new ApiError(
                500,
                "Unable to post transfer"
            );
        }


        //audit section
        await createAuditLog(client, {
            userId,
            action: "TRANSFER_CREATED",
            entityType: "TRANSFER",
            entityId: transfer.id,
            metadata: {
                fromAccountId: input.fromAccountId,
                toAccountId: input.toAccountId,
                amount: input.amount,
                currency: input.currency
            }
        })
        await linkIdempotencyToTransfer(
            client,
            idempotency.record.id,
            transfer.id
        )
        await client.query("COMMIT");
        transactionStarted = false;

        return {
            transferId: transfer.id,
            fromAccountId,
            toAccountId,
            amount: transferAmount.toString(),
            currency,
            status: postedTransfer.status,
            createdAt: transfer.created_at
        };

    } catch (error) {

        if (transactionStarted) {
            await client.query("ROLLBACK");
        }
        throw error;

    } finally {
        client.release();
    }
}
export async function getTransferByIdService(
    transferId: string,
    userId: string
) {
    const transfer = await getTransferById(
        transferId,
        userId
    );

    if (!transfer) {
        throw new ApiError(404, "Transfer not found");
    }

    return transfer;
}
export async function listTransfersService(
    userId: string,
    page: number,
    limit: number
) {
    const offset = (page - 1) * limit;

    const transfers = await findTransfersByUser(
        userId,
        limit,
        offset
    );
    if (transfers.length === 0) {
        throw new ApiError(404, "Transfer not found");
    }

    return {
        transfers,
        pagination: {
            page,
            limit,
            hasMore: transfers.length === limit
        }
    };
}
export async function ReverseTransferService(transferId: string,
    userId: string) {

    const client = await pool.connect()
    try {
        await client.query("BEGIN")

        const original = await findTransferForUpdate(client, transferId)
        if (!original) {
            throw new ApiError(404, "Transfer not found");
        }

        const accounts = await lockAccounts(client, [
            original.from_account,
            original.to_account
        ])

        if (accounts.length !== 2) {
            throw new ApiError(404, "Transfer accounts not found")
        }

        const sender = accounts.find(
            account => account.id === original.from_account
        );
        const receiver = accounts.find(
            account => account.id === original.to_account
        );

        if (!sender || !receiver) {
            throw new ApiError(400, "Invalid transfer accounts");
        }
        if (receiver.user_id !== userId) {
            throw new ApiError(
                403,
                "Only the receiver can initiate a refund"
            );
        }
        if (original.reversal_of_transfer_id !== null) {
            throw new ApiError(
                400,
                "A refund transaction cannot be reversed"
            );
        }

        if (original.status === "REVERSED") {
            const existingReversal = await findReversalByOriginalId(
                client,
                original.id
            );

            if (!existingReversal) {
                throw new ApiError(500,
                    "Original transfer is reversed but reversal record is missing"
                )
            }

            await client.query("COMMIT")
            return existingReversal
        }


        if (original.status !== "POSTED") {
            throw new ApiError(400,
                "Only POSTED transfers can be reversed",
            );
        }

        const receiverBalance = await getAccountBalance(
            client,
            original.to_account
        );

        const amount = BigInt(original.amount);

        if (receiverBalance < amount) {
            throw new ApiError(400,
                "Receiver has insufficient balance for reversal")
        }
        const reversal = await createReversalTransfer(
            client,
            original
        )

        await createLedgerEntry(
            client,
            reversal.id,
            original.to_account,
            "DEBIT",
            amount.toString(),
            1
        );

        await createLedgerEntry(
            client,
            reversal.id,
            original.from_account,
            "CREDIT",
            amount.toString(),
            2
        )
        const postedReversal = await markTransferPosted(
            client,
            reversal.id
        );

        const reversedOriginal = await markOriginalTransferReversed(
            client,
            original.id
        )
        if (!reversedOriginal) {
            throw new ApiError(409,
                "Could not mark original transfer as REVERSED"
            );
        }
        await createAuditLog(client, {
            userId,
            action: "TRANSFER_REFUNDED",
            entityType: "TRANSFER",
            entityId: original.id,
            metadata: {
                originalTransferId: original.id,
                reversalTransferId: reversal.id,
                fromAccountId: original.to_account,
                toAccountId: original.from_account,
                amount: original.amount,
                currency: original.currency
            }
        });

        await client.query("COMMIT");

        return {
            originalTransferId: original.id,
            originalStatus: reversedOriginal.status,
            reversalTransfer: postedReversal
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
}


