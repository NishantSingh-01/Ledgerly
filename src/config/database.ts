import { Pool } from "pg"
import env from "./env";

const connectionString = env.DATABASE_URL

if (!connectionString) {
    throw new Error('DATABASE_URL is not set in the environment');
}
export const pool = new Pool({
    connectionString: connectionString,

    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

pool.on('error', (err) => {
    console.error('Unexpected idle PostgreSQL client error:', err);
    process.exit(1);
})