import type { PoolClient } from "pg";

interface IdempotencyRecord {
    id: string;
    user_id: string;
    idempotency_key: string;
    request_hash: string;
    transfer_id: string | null;
}

interface ReserveIdempotencyResult {
    created: boolean;
    record: IdempotencyRecord;
}

export async function reserveIdempotencyKey(
    client: PoolClient,
    userId: string,
    idempotencyKey: string,
    requestHash: string
): Promise<ReserveIdempotencyResult> {

    const result = await client.query<IdempotencyRecord>(
        `
        INSERT INTO idempotency_keys (
            user_id,
            idempotency_key,
            request_hash
        )
        VALUES ($1, $2, $3)
        ON CONFLICT (user_id, idempotency_key)
        DO NOTHING
        RETURNING *
        `,
        [userId, idempotencyKey, requestHash]
    )

    if (result.rows.length > 0) {
        return {
            created: true,
            record: result.rows[0]
        };
    }

    const existing = await client.query<IdempotencyRecord>(
        `
        SELECT *
        FROM idempotency_keys
        WHERE user_id = $1
          AND idempotency_key = $2
        FOR UPDATE
        `,
        [userId, idempotencyKey]
    );

    if (!existing.rows[0]) {
        throw new Error("Could not retrieve idempotency record");
    }

    return {
        created: false,
        record: existing.rows[0]
    }
}

export async function linkIdempotencyToTransfer(
    client: PoolClient,
    idempotencyKeyId: string,
    transferId: string
) {
    const result = await client.query(
        `
        UPDATE idempotency_keys
        SET transfer_id = $1
        WHERE id = $2
          AND transfer_id IS NULL
        RETURNING id
        `,
        [transferId, idempotencyKeyId]
    )
    
    if (result.rowCount !== 1) {
        throw new Error("Could not link idempotency key to transfer");
    }
}