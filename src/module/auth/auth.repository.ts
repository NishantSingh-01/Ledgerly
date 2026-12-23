import { pool } from "../../config/database";


interface CreateUserInput {
    email: string;
    passwordHash: string;
}

export async function createUser(input: CreateUserInput) {
    const query = `
        INSERT INTO users (email, password_hash)
        VALUES ($1, $2)
        RETURNING id, email, created_at;
    `;

    const result = await pool.query(query, [
        input.email,
        input.passwordHash,
    ]);

    return result.rows[0];
}

export async function findUserByEmail(email: string) {
    const query = `
        SELECT id, email, password_hash
        FROM users
        WHERE email = $1;
    `;

    const result = await pool.query(query, [email]);

    return result.rows[0] ?? null
}

export async function findUserById(userId: string) {
    const query = `
        SELECT
            id,
            email,
            created_at
        FROM users
        WHERE id = $1
        LIMIT 1;
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0] ?? null;
}