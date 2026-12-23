import { pool } from "../../config/database";

interface CreateAccountInput {
    userId: string;
    currency: string;
}

export async function createAccount(input: CreateAccountInput) {
    const query = `
        INSERT INTO accounts (
            user_id,
            account_type,
            currency
        )
        VALUES ($1, 'USER', $2)
        RETURNING id, user_id, account_type, currency, created_at;
    `;

    const result = await pool.query(query, [
        input.userId,
        input.currency,
    ]);

    return result.rows[0];
}

export async function findAccountsByUserId(userId: string) {
    const query = `
        SELECT
            id,
            user_id,
            account_type,
            currency,
            created_at
        FROM accounts
        WHERE user_id = $1
        ORDER BY created_at DESC;
    `;

    const result = await pool.query(query, [userId]);

    return result.rows;
}

export async function findAccountById(
    accountId: string,
    userId: string
) {
    const query = `
        SELECT
            id,
            user_id,
            account_type,
            currency,
            created_at
        FROM accounts
        WHERE id = $1 AND user_id = $2
        LIMIT 1;
    `;

    const result = await pool.query(query, [accountId, userId]);

    return result.rows[0] ?? null;
}