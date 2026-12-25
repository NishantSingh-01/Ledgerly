import express from 'express';
import { Request, Response, NextFunction } from 'express';
import authRoutes from "./module/auth/auth.routes"
import { errorHandler } from './middleware/error.middleware';
import accountRoutes from "../src/module/account/account.routes";
import transferRoutes from "../src/module/transfers/transfer.routes"

const app = express();

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use("/api/v1/auth", authRoutes)
app.use("/api/v1/account", accountRoutes)
app.use("/api/v1/transfer", transferRoutes)

app.use(errorHandler)


export default app