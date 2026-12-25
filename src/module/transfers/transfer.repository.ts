import type { PoolClient } from "pg";

interface Account {
    id: string;
    user_id: string | null;
    account_type: string;
    currency: string;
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