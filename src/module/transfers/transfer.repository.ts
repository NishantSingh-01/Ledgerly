import type { PoolClient } from "pg";
import { pool } from "../../config/database";

interface Account {
    id: string;
    user_id: string | null;
    account_type: string;
    currency: string;
}
interface TransferDetails {
    id: string;
    from_account: string;
    to_account: string;
    amount: string;
    currency: string;
    status: string;
    reversal_of_transfer_id: string | null;
    created_at: Date;
    sender: {
        id: string;
        account_type: string;
    };
    receiver: {
        id: string;
        account_type: string;
    };
}
interface LedgerEntry {
    id: string;
    account_id: string;
    direction: "DEBIT" | "CREDIT";
    amount: string;
    sequence_number: number;
    created_at: Date;
}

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
          AND t.status = 'POSTED'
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