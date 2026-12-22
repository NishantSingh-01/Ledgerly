import dotenv from 'dotenv';
import app from './app';
import { Request, Response, NextFunction } from 'express'
dotenv.config();



app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).json({
        status: 'ok',
        service: 'ledgerly'
    })
})

app.listen(process.env.PORT, () => {
    console.log(`Server is running on port ${process.env.PORT}`);
})