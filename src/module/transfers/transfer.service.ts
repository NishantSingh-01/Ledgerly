import type { CreateTransferInput } from "./transfer.schema.js";
import { findTransfersByUser } from "./transfer.repository";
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

export async function executeTransfer(
    userId: string,
    input: CreateTransferInput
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


        const balance = await getAccountBalance(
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
        throw new ApiError(404,"Transfer not found");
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
    if(transfers.length===0) {
         throw new ApiError(404,"Transfer not found");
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