import dotenv from 'dotenv';
import app from './app';
import { Request, Response, NextFunction } from 'express'
import env from './config/env';
dotenv.config();



app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).json({
        status: 'ok',
        service: 'ledgerly is Running 〰️'
    })
})

app.listen(env.PORT, () => {
    console.log(`Server is running on port ${env.PORT}`);
})