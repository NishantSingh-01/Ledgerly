import express from 'express';
import { Request, Response, NextFunction } from 'express';
import authRoutes from "./module/auth/auth.routes"
import { errorMiddleware } from './middleware/error.middleware';

const app = express();

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use("/api/auth", authRoutes)

app.use(errorMiddleware)


export default app