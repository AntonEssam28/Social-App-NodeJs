import "reflect-metadata";
import express, { NextFunction,Request,Response } from 'express';
import cookieParser from 'cookie-parser';
import {router} from './route';
import { globalErrorHandler } from './lib/error/error.handler';
import cors from 'cors';


export function createApp() {
    const app = express()
    app.use(express.json())
    app.use(cookieParser())
    app.use('/api',router)
    app.use(globalErrorHandler)
    app.use(cors({origin:'*'}))
    app.post('/',(req:Request,res:Response,next:NextFunction)=>{
        console.log(req.body);
        res.send('OK')
    })
    return app;
} 