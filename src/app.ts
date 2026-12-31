import express from 'express';
import { Request, Response, NextFunction } from 'express';
import authRoutes from "./module/auth/auth.routes"
import { errorHandler } from './middleware/error.middleware';
import accountRoutes from "./module/account/account.routes";
import transferRoutes from "./module/transfers/transfer.routes"
import auditRoutes from "./module/audit/audit.routes"
import riskRoutes from "./module/risk/risk.routes";
import { httpLogger } from './middleware/httpLogger.middleware';

const app = express();

app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(httpLogger)


app.use("/api/v1/auth", authRoutes)
app.use("/api/v1/account", accountRoutes)
app.use("/api/v1/transfer", transferRoutes)
app.use("/api/v1/audit", auditRoutes)
app.use("/api/v1/risk", riskRoutes)

app.use(errorHandler)


export default app