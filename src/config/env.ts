import dotenv from "dotenv"
dotenv.config()

const env = {
    PORT: process.env.PORT || 2000,
    NODE_ENV: process.env.NODE_ENV || "development",
    CORS_ORIGIN: process.env.CORS_ORIGIN || "http://localhost:8000",
    REDIS_URL: process.env.REDIS_URL || "redis://localhost:6379",
    DATABASE_URL: process.env.DATABASE_URL
}
export default env