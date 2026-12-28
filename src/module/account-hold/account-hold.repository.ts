import type { PoolClient } from "pg";

interface AccountHold {
    id: string;
    transfer_id: string;
    account_id: string;
    amount: string;
    status: "ACTIVE" | "CAPTURED" | "RELEASED";
    created_at: Date;
    resolved_at: Date | null;
}


export async function createAccountHold(
    client: PoolClient,
    transferId: string,
    accountId: string,
    amount: number
): Promise<AccountHold> {

    const result = await client.query<AccountHold>(
        `
        INSERT INTO account_holds (
            transfer_id,
            account_id,
            amount
        )
        VALUES ($1, $2, $3)
        RETURNING *
        `,
        [transferId, accountId, amount]
    );

    return result.rows[0];
}

export async function getActiveHoldTotal(
    client: PoolClient,
    accountId: string
): Promise<string> {

    const result = await client.query<{ total: string }>(
        `
        SELECT COALESCE(SUM(amount), 0)::text AS total
        FROM account_holds
        WHERE account_id = $1
          AND status = 'ACTIVE'
        `,
        [accountId]
    );

    return result.rows[0].total;
}

export async function captureAccountHold(
    client: PoolClient,
    transferId: string
): Promise<AccountHold | null> {

    const result = await client.query<AccountHold>(
        `
        UPDATE account_holds
        SET
            status = 'CAPTURED',
            resolved_at = NOW()
        WHERE transfer_id = $1
          AND status = 'ACTIVE'
        RETURNING *
        `,
        [transferId]
    );

    return result.rows[0] ?? null;
}

export async function releaseAccountHold(
    client: PoolClient,
    transferId: string
): Promise<AccountHold | null> {

    const result = await client.query<AccountHold>(
        `
        UPDATE account_holds
        SET
            status = 'RELEASED',
            resolved_at = NOW()
        WHERE transfer_id = $1
          AND status = 'ACTIVE'
        RETURNING *
        `,
        [transferId]
    );

    return result.rows[0] ?? null;
}