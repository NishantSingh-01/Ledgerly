import dotenv from "dotenv"
dotenv.config()

const env = {
    PORT: process.env.PORT || 2000,
    NODE_ENV: process.env.NODE_ENV || "development",
    CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:2000",
    REDIS_URL: process.env.REDIS_URL,
    DATABASE_URL: process.env.DATABASE_URL,
    MIGRATION_DATABASE_URL: process.env.MIGRATION_DATABASE_URL,
    JWT_SECRET:
        process.env.JWT_SECRET ||
        (process.env.NODE_ENV !== "production" ? "ledgerly-dev-jwt-secret" : undefined),
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
}
export default env