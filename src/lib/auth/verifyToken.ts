import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { env } from "../config/env";
import { cacheProvider } from "../cache/init";
import { AppError } from "../error/error";
import { TUserPayload } from "../interface/userPayload.interface";

export function extractBearerToken(headerValue?: string | null): string | undefined {
    if (typeof headerValue !== "string") return undefined;
    const trimmed = headerValue.trim();
    if (!trimmed) return undefined;
    if (trimmed.toLowerCase().startsWith("bearer ")) {
        const token = trimmed.slice(7).trim();
        return token || undefined;
    }
    return trimmed;
}

export async function verifyAccessToken(rawToken: string): Promise<TUserPayload> {
    const token = extractBearerToken(rawToken);
    if (!token) {
        throw new AppError("No token provided", 401);
    }

    let payload: string | jwt.JwtPayload;
    try {
        payload = jwt.verify(token, env.jwt.secret);
    } catch {
        throw new AppError("Invalid or expired access token", 401);
    }

    if (
        typeof payload === "string" ||
        payload.tokenType !== "access" ||
        typeof payload.id !== "string" ||
        typeof payload.jti !== "string" ||
        !Types.ObjectId.isValid(payload.id)
    ) {
        throw new AppError("Invalid access token", 401);
    }

    if (await cacheProvider.get(`revoked-token:${payload.jti}`)) {
        throw new AppError("Access token has been revoked", 401);
    }

    return payload as TUserPayload;
}
