import express from 'express';
import { Request, Response, NextFunction } from 'express';
import authRoutes from "./module/auth/auth.routes"
import { errorHandler } from './middleware/error.middleware';

const app = express();

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use("/api/v1/auth", authRoutes)

app.use(errorHandler)


export default app