import express from 'express';
import { Request, Response, NextFunction } from 'express';
import authRoutes from "./module/auth/auth.routes"

const app = express();

app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use("/api/auth", authRoutes)


export default app