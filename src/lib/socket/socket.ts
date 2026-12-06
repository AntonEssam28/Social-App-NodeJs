import type http from "http";
import { Server as SocketIOServer } from "socket.io";
import { Types } from "mongoose";
import container from "../di/container";
import { TOKENS } from "../di/tokens";
import { verifyAccessToken } from "../auth/verifyToken";
import { TUserPayload } from "../interface/userPayload.interface";
import type { ChatService } from "../../app/chat/service/chat.service";

export interface SerializedMessage {
    id: string;
    _id: string;
    senderId: string;
    receiverId: string;
    content: string;
    isSeen: boolean;
    createdAt: string;
}

interface SendMessagePayload {
    receiverId?: unknown;
    to?: unknown;
    content?: unknown;
    message?: unknown;
}

interface TypingPayload {
    receiverId?: unknown;
    to?: unknown;
    isTyping?: unknown;
}

type SendMessageAck = (response: {
    success: boolean;
    data?: SerializedMessage;
    error?: string;
}) => void;

interface ClientToServerEvents {
    send_message: (payload: SendMessagePayload, ack?: SendMessageAck) => void;
    typing: (payload: TypingPayload) => void;
    stop_typing: (payload: TypingPayload) => void;
}

interface ServerToClientEvents {
    new_message: (message: SerializedMessage) => void;
    message_sent: (message: SerializedMessage) => void;
    chat_error: (payload: { message: string }) => void;
    user_online: (payload: { userId: string; timestamp: string }) => void;
    user_offline: (payload: { userId: string; timestamp: string }) => void;
    user_typing: (payload: {
        userId: string;
        senderId: string;
        receiverId: string;
        isTyping: boolean;
    }) => void;
}

interface InterServerEvents {}

export interface SocketData {
    userId: string;
    user: TUserPayload;
}

export type TypedSocketServer = SocketIOServer<
    ClientToServerEvents,
    ServerToClientEvents,
    InterServerEvents,
    SocketData
>;

let ioInstance: TypedSocketServer | null = null;
const activeUserConnections = new Map<string, number>();

export function getSocketServer(): TypedSocketServer | null {
    return ioInstance;
}

export function emitNewMessageToUsers(message: SerializedMessage) {
    if (!ioInstance) return;
    ioInstance.to(`user:${message.receiverId}`).emit("new_message", message);
}

export function initSocketServer(httpServer: http.Server): TypedSocketServer {
    const chatService = container.resolve<ChatService>(TOKENS.chatService);

    const io: TypedSocketServer = new SocketIOServer(httpServer, {
        cors: {
            origin: "*",
            credentials: true
        }
    });

    io.use(async (socket, next) => {
        try {
            const authToken = socket.handshake.auth?.token;
            const headerToken = socket.handshake.headers?.authorization;
            const rawToken =
                typeof authToken === "string" && authToken.trim().length > 0
                    ? authToken
                    : typeof headerToken === "string"
                      ? headerToken
                      : undefined;

            if (!rawToken) {
                return next(new Error("Authentication token is required"));
            }

            const userPayload = await verifyAccessToken(rawToken);
            socket.data.userId = userPayload.id;
            socket.data.user = userPayload;
            next();
        } catch (error) {
            const message =
                error instanceof Error ? error.message : "Socket authentication failed";
            next(new Error(message));
        }
    });

    io.on("connection", (socket) => {
        const userId = socket.data.userId;
        const personalRoom = `user:${userId}`;
        void socket.join(personalRoom);

        const prevCount = activeUserConnections.get(userId) ?? 0;
        activeUserConnections.set(userId, prevCount + 1);
        if (prevCount === 0) {
            socket.broadcast.emit("user_online", {
                userId,
                timestamp: new Date().toISOString()
            });
        }

        socket.on("send_message", async (payload, ack) => {
            try {
                const rawReceiverId = payload?.receiverId ?? payload?.to;
                const rawContent = payload?.content ?? payload?.message;

                if (typeof rawReceiverId !== "string" || !Types.ObjectId.isValid(rawReceiverId)) {
                    throw new Error("Valid receiverId is required");
                }

                const saved = await chatService.sendMessage(userId, rawReceiverId, rawContent);
                const serialized: SerializedMessage = {
                    id: saved._id.toString(),
                    _id: saved._id.toString(),
                    senderId: saved.senderId.toString(),
                    receiverId: saved.receiverId.toString(),
                    content: saved.content,
                    isSeen: saved.isSeen,
                    createdAt: (saved.createdAt ?? new Date()).toISOString()
                };

                // Targeted strictly to receiver's personal room (never io.emit)
                io.to(`user:${serialized.receiverId}`).emit("new_message", serialized);
                socket.to(personalRoom).emit("new_message", serialized);
                socket.emit("message_sent", serialized);
                ack?.({ success: true, data: serialized });
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Failed to send message";
                socket.emit("chat_error", { message });
                ack?.({ success: false, error: message });
            }
        });

        socket.on("typing", (payload) => {
            const rawReceiverId = payload?.receiverId ?? payload?.to;
            if (typeof rawReceiverId !== "string" || !Types.ObjectId.isValid(rawReceiverId)) {
                return;
            }
            if (rawReceiverId === userId) return;

            const isTyping =
                typeof payload?.isTyping === "boolean" ? payload.isTyping : true;

            io.to(`user:${rawReceiverId}`).emit("user_typing", {
                userId,
                senderId: userId,
                receiverId: rawReceiverId,
                isTyping
            });
        });

        socket.on("stop_typing", (payload) => {
            const rawReceiverId = payload?.receiverId ?? payload?.to;
            if (typeof rawReceiverId !== "string" || !Types.ObjectId.isValid(rawReceiverId)) {
                return;
            }
            if (rawReceiverId === userId) return;

            io.to(`user:${rawReceiverId}`).emit("user_typing", {
                userId,
                senderId: userId,
                receiverId: rawReceiverId,
                isTyping: false
            });
        });

        socket.on("disconnect", () => {
            const currentCount = activeUserConnections.get(userId) ?? 0;
            if (currentCount <= 1) {
                activeUserConnections.delete(userId);
                socket.broadcast.emit("user_offline", {
                    userId,
                    timestamp: new Date().toISOString()
                });
            } else {
                activeUserConnections.set(userId, currentCount - 1);
            }
        });
    });

    ioInstance = io;
    return io;
}
