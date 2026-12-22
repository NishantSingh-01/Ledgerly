import express from 'express';
import { Request, Response, NextFunction } from 'express';


const app = express();

app.use(express.json())
app.use(express.urlencoded({ extended: true }))



export default app