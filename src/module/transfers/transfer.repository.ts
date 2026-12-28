import type { PoolClient } from "pg";
import { pool } from "../../config/database";
import { Account , TransferDetails, LedgerEntry, TransferListItem,TransferForReversal} from "./transfer.types";


export async function lockAccounts(
    client: PoolClient,
    accountIds: string[]
) {
    const result = await client.query<Account>(
        `
        SELECT
            id,
            user_id,
            account_type,
            currency
        FROM accounts
        WHERE id = ANY($1::uuid[])
        ORDER BY id
        FOR UPDATE
        `,
        [accountIds]
    );

    return result.rows;
}


export async function getAccountBalance(
    client: PoolClient,
    accountId: string
) {
    const result = await client.query(
        `
        SELECT
            COALESCE(
                SUM(
                    CASE
                        WHEN le.direction = 'CREDIT'
                            THEN le.amount
                        WHEN le.direction = 'DEBIT'
                            THEN -le.amount
                    END
                ),
                0
            )::text AS balance
        FROM ledger_entries le
        JOIN transfers t
            ON t.id = le.transfer_id
        WHERE le.account_id = $1
          AND t.status IN ('POSTED', 'REVERSED')
        `,
        [accountId]
    );

    return BigInt(result.rows[0].balance);
}

export async function createTransfer(
    client: PoolClient,
    fromAccountId: string,
    toAccountId: string,
    amount: string,
    currency: string
) {
    const result = await client.query(
        `
        INSERT INTO transfers (
            from_account,
            to_account,
            amount,
            currency,
            status
        )
        VALUES ($1, $2, $3, $4, 'PENDING')
        RETURNING *
        `,
        [
            fromAccountId,
            toAccountId,
            amount,
            currency
        ]
    );

    return result.rows[0];
}


export async function createLedgerEntry(
    client: PoolClient,
    transferId: string,
    accountId: string,
    direction: "DEBIT" | "CREDIT",
    amount: string,
    sequenceNumber: number
) {
    await client.query(
        `
        INSERT INTO ledger_entries (
            transfer_id,
            account_id,
            direction,
            amount,
            sequence_number
        )
        VALUES ($1, $2, $3, $4, $5)
        `,
        [
            transferId,
            accountId,
            direction,
            amount,
            sequenceNumber
        ]
    );
}


export async function markTransferPosted(
    client: PoolClient,
    transferId: string
) {
    const result = await client.query(
        `
        UPDATE transfers
        SET status = 'POSTED'
        WHERE id = $1
          AND status = 'PENDING'
        RETURNING id, status
        `,
        [transferId]
    );

    return result.rows[0];
}

export async function getTransferById( transferId: string, userId: string) {
    const result = await pool.query<TransferDetails>(`
           SELECT
            t.id,
            t.from_account,
            t.to_account,
            t.amount::text,
            t.currency,
            t.status,
            t.reversal_of_transfer_id,
            t.created_at,
            
            json_build_object(
                'id', sender.id,
                'account_type', sender.account_type
            ) AS sender,

            json_build_object(
                'id', receiver.id,
                'account_type', receiver.account_type
            ) AS receiver

            FROM transfers t
            
            JOIN accounts sender
            ON sender.id = t.from_account

           JOIN accounts receiver
            ON receiver.id = t.to_account

              WHERE t.id = $1
          AND (
              sender.user_id = $2
              OR receiver.user_id = $2
          ) 
        `, [transferId, userId])

    if (result.rows.length === 0) {
        return null;
    }

    const transfer = result.rows[0];
    const entriesResult = await pool.query<LedgerEntry>(
        `
        SELECT
            id,
            account_id,
            direction,
            amount::text,
            sequence_number,
            created_at
        FROM ledger_entries
        WHERE transfer_id = $1
        ORDER BY sequence_number ASC
        `,
        [transferId]
    );

    return {
        ...transfer,
        entries: entriesResult.rows
    }
}


export async function findTransfersByUser(
    userId: string,
    limit: number,
    offset: number
) {
    const result = await pool.query<TransferListItem>(
        `
        SELECT
            t.id,
            t.from_account,
            t.to_account,
            t.amount::text,
            t.currency,
            t.status,
            t.reversal_of_transfer_id,
            t.created_at,

            json_build_object(
                'id', sender.id,
                'account_type', sender.account_type
            ) AS sender,

            json_build_object(
                'id', receiver.id,
                'account_type', receiver.account_type
            ) AS receiver

        FROM transfers t

        JOIN accounts sender
            ON sender.id = t.from_account

        JOIN accounts receiver
            ON receiver.id = t.to_account

        WHERE
            sender.user_id = $1
            OR receiver.user_id = $1

        ORDER BY t.created_at DESC, t.id DESC

        LIMIT $2
        OFFSET $3
        `,
        [userId, limit, offset]
    );

    return result.rows;
}


export async function findTransferForUpdate(
    client: PoolClient,
    transferId: string
) {
    const result = await client.query<TransferForReversal>(
        `
        SELECT
            id,
            from_account,
            to_account,
            amount::text,
            currency,
            status,
            reversal_of_transfer_id
        FROM transfers
        WHERE id = $1
        FOR UPDATE
        `,
        [transferId]
    )

    return result.rows[0] ?? null;
}

export async function createReversalTransfer(
    client: PoolClient,
    original: TransferForReversal
) {
    const result = await client.query(
        `
        INSERT INTO transfers (
            from_account,
            to_account,
            amount,
            currency,
            status,
            reversal_of_transfer_id
        )
        VALUES ($1, $2, $3, $4, 'PENDING', $5)
        RETURNING *
        `,
        [
            original.to_account,
            original.from_account,
            original.amount,
            original.currency,
            original.id
        ]
    );

    return result.rows[0];
}

export async function findReversalByOriginalId(
    client: PoolClient,
    originalTransferId: string
) {
    const result = await client.query(
        `
        SELECT *
        FROM transfers
        WHERE reversal_of_transfer_id = $1
        `,
        [originalTransferId]
    );

    return result.rows[0] ?? null;
}

export async function markOriginalTransferReversed(
    client: PoolClient,
    transferId: string
) {
    const result = await client.query(
        `
        UPDATE transfers
        SET status = 'REVERSED'
        WHERE id = $1
          AND status = 'POSTED'
        RETURNING id, status
        `,
        [transferId]
    );

    return result.rows[0] ?? null;
}

export async function findTransferByIdWithClient(
    client: PoolClient,
    transferId: string,
    userId: string
) {
    const transferResult = await client.query(
        `
        SELECT
            t.*,
            json_build_object(
                'id', sender.id,
                'userId', sender.user_id,
                'accountType', sender.account_type
            ) AS sender,
            json_build_object(
                'id', receiver.id,
                'userId', receiver.user_id,
                'accountType', receiver.account_type
            ) AS receiver
        FROM transfers t
        JOIN accounts sender
            ON sender.id = t.from_account
        JOIN accounts receiver
            ON receiver.id = t.to_account
        WHERE t.id = $1
          AND (
              sender.user_id = $2
              OR receiver.user_id = $2
          )
        `,
        [transferId, userId]
    );

    const transfer = transferResult.rows[0];
    if (!transfer) {
        return null;
    }

    const entriesResult = await client.query(
        `
        SELECT *
        FROM ledger_entries
        WHERE transfer_id = $1
        ORDER BY sequence_number ASC
        `,
        [transferId]
    );

    return {
        ...transfer,
        entries: entriesResult.rows
    };
}

export async function markTransferFailed(
    client: PoolClient,
    transferId: string
) {
    const result = await client.query(
        `
        UPDATE transfers
        SET status = 'FAILED'
        WHERE id = $1
          AND status = 'PENDING'
        RETURNING *
        `,
        [transferId]
    );

    return result.rows[0] ?? null;
}