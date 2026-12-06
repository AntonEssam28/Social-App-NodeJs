import { AppError } from "../error/error";
import { NextFunction, Response, Request } from "express";
import { extractBearerToken, verifyAccessToken } from "./verifyToken";

export async function authGuard(req: Request, res: Response, next: NextFunction) {
    try {
        const token =
            req.cookies?.access_token ??
            extractBearerToken(req.headers.authorization);
        if (!token) throw new AppError("No token provided", 403);

        req.user = await verifyAccessToken(token);
        next();
    } catch (error) {
        next(error);
    }
}