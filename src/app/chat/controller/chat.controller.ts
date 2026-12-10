import { NextFunction, Request, Response } from "express";
import { inject, injectable } from "tsyringe";
import { AppError } from "../../../lib/error/error";
import { TOKENS } from "../../../lib/di/tokens";
import { ChatService } from "../service/chat.service";
import {
    emitNewMessageToUsers,
    emitPublicMessageToRoom,
    serializeMessageDocument
} from "../../../lib/socket/socket";

@injectable()
export class ChatController {
    constructor(
        @inject(TOKENS.chatService) private readonly chatService: ChatService
    ) {}

    private getUserId(req: Request): string {
        const userId = req.user?.id;
        if (!userId) throw new AppError("Authentication required", 401);
        return userId;
    }

    private getParam(req: Request, name: string): string {
        const value = req.params[name];
        if (typeof value !== "string") throw new AppError(`Invalid ${name}`, 400);
        return value;
    }

    private parsePagination(req: Request) {
        const rawLimit = typeof req.query.limit === "string" ? Number(req.query.limit) : 50;
        const rawOffset = typeof req.query.offset === "string" ? Number(req.query.offset) : 0;
        return {
            limit: Number.isFinite(rawLimit) ? rawLimit : 50,
            offset: Number.isFinite(rawOffset) ? rawOffset : 0
        };
    }

    sendPrivateMessage = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const body = (req.body ?? {}) as Record<string, unknown>;
            const rawReceiverId = req.params.receiverId ?? body.receiverId ?? body.to;
            if (typeof rawReceiverId !== "string") {
                throw new AppError("Valid receiverId is required", 400);
            }

            const saved = await this.chatService.sendPrivateMessage(
                this.getUserId(req),
                rawReceiverId,
                body.content ?? body.message
            );
            emitNewMessageToUsers(serializeMessageDocument(saved));

            res.status(201).json({
                message: "Private message sent successfully",
                success: true,
                data: saved
            });
        } catch (error) {
            next(error);
        }
    };

    getPrivateHistory = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { limit, offset } = this.parsePagination(req);
            const messages = await this.chatService.getMessageHistory(
                this.getUserId(req),
                this.getParam(req, "withUserId"),
                limit,
                offset
            );
            res.json({ success: true, data: messages });
        } catch (error) {
            next(error);
        }
    };

    markConversationSeen = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const modifiedCount = await this.chatService.markConversationSeen(
                this.getUserId(req),
                this.getParam(req, "withUserId")
            );
            res.json({
                message: "Conversation marked as seen",
                success: true,
                data: { modifiedCount }
            });
        } catch (error) {
            next(error);
        }
    };

    getConversations = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const conversations = await this.chatService.getConversations(
                this.getUserId(req)
            );
            res.json({ success: true, data: conversations });
        } catch (error) {
            next(error);
        }
    };

    sendPublicMessage = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const body = (req.body ?? {}) as Record<string, unknown>;
            const rawRoom = req.params.room ?? body.room;
            const saved = await this.chatService.sendPublicMessage(
                this.getUserId(req),
                body.content ?? body.message,
                rawRoom
            );
            emitPublicMessageToRoom(serializeMessageDocument(saved));

            res.status(201).json({
                message: "Public message sent successfully",
                success: true,
                data: saved
            });
        } catch (error) {
            next(error);
        }
    };

    getPublicMessages = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { limit, offset } = this.parsePagination(req);
            const rawRoom = req.params.room ?? req.query.room;
            const messages = await this.chatService.getPublicMessages(
                this.getUserId(req),
                rawRoom,
                limit,
                offset
            );
            res.json({ success: true, data: messages });
        } catch (error) {
            next(error);
        }
    };

    getPublicRooms = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const rooms = await this.chatService.getPublicRooms();
            res.json({ success: true, data: rooms });
        } catch (error) {
            next(error);
        }
    };
}
