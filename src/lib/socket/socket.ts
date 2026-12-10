import type http from "http";
import { Server as SocketIOServer } from "socket.io";
import { Types } from "mongoose";
import container from "../di/container";
import { TOKENS } from "../di/tokens";
import { verifyAccessToken } from "../auth/verifyToken";
import { TUserPayload } from "../interface/userPayload.interface";
import {
    ChatService,
    DEFAULT_PUBLIC_ROOM
} from "../../app/chat/service/chat.service";
import type { IMessage, MessageScope } from "../../app/chat/model/message.model";

export interface SerializedMessage {
    id: string;
    _id: string;
    type: MessageScope;
    room: string | null;
    senderId: string;
    receiverId: string | null;
    content: string;
    isSeen: boolean;
    createdAt: string;
}

interface SendMessagePayload {
    type?: unknown;
    isPublic?: unknown;
    room?: unknown;
    receiverId?: unknown;
    to?: unknown;
    content?: unknown;
    message?: unknown;
}

interface SendPublicMessagePayload {
    room?: unknown;
    content?: unknown;
    message?: unknown;
}

interface PublicRoomPayload {
    room?: unknown;
}

interface TypingPayload {
    receiverId?: unknown;
    to?: unknown;
    isTyping?: unknown;
}

interface PublicTypingPayload {
    room?: unknown;
    isTyping?: unknown;
}

type SendMessageAck = (response: {
    success: boolean;
    data?: SerializedMessage;
    error?: string;
}) => void;

type RoomAck = (response: {
    success: boolean;
    room?: string;
    error?: string;
}) => void;

interface ClientToServerEvents {
    send_message: (payload: SendMessagePayload, ack?: SendMessageAck) => void;
    send_private_message: (payload: SendMessagePayload, ack?: SendMessageAck) => void;
    send_public_message: (payload: SendPublicMessagePayload, ack?: SendMessageAck) => void;
    join_public_room: (payload: PublicRoomPayload, ack?: RoomAck) => void;
    leave_public_room: (payload: PublicRoomPayload, ack?: RoomAck) => void;
    typing: (payload: TypingPayload) => void;
    stop_typing: (payload: TypingPayload) => void;
    public_typing: (payload: PublicTypingPayload) => void;
    stop_public_typing: (payload: PublicTypingPayload) => void;
}

interface ServerToClientEvents {
    new_message: (message: SerializedMessage) => void;
    new_private_message: (message: SerializedMessage) => void;
    new_public_message: (message: SerializedMessage) => void;
    message_sent: (message: SerializedMessage) => void;
    public_message_sent: (message: SerializedMessage) => void;
    public_room_user_joined: (payload: {
        userId: string;
        room: string;
        timestamp: string;
    }) => void;
    public_room_user_left: (payload: {
        userId: string;
        room: string;
        timestamp: string;
    }) => void;
    chat_error: (payload: { message: string }) => void;
    user_online: (payload: { userId: string; timestamp: string }) => void;
    user_offline: (payload: { userId: string; timestamp: string }) => void;
    user_typing: (payload: {
        userId: string;
        senderId: string;
        receiverId: string;
        isTyping: boolean;
    }) => void;
    user_public_typing: (payload: {
        userId: string;
        senderId: string;
        room: string;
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

export function serializeMessageDocument(
    doc: IMessage & { _id: Types.ObjectId }
): SerializedMessage {
    return {
        id: doc._id.toString(),
        _id: doc._id.toString(),
        type: doc.type ?? "private",
        room: doc.room ?? null,
        senderId: doc.senderId.toString(),
        receiverId: doc.receiverId ? doc.receiverId.toString() : null,
        content: doc.content,
        isSeen: doc.isSeen,
        createdAt: (doc.createdAt ?? new Date()).toISOString()
    };
}

export function getSocketServer(): TypedSocketServer | null {
    return ioInstance;
}

export function emitNewMessageToUsers(message: SerializedMessage) {
    if (!ioInstance) return;
    if (message.type === "public") {
        const roomName = `public:${message.room ?? DEFAULT_PUBLIC_ROOM}`;
        ioInstance.to(roomName).emit("new_public_message", message);
        return;
    }
    if (message.receiverId) {
        ioInstance.to(`user:${message.receiverId}`).emit("new_message", message);
        ioInstance.to(`user:${message.receiverId}`).emit("new_private_message", message);
        ioInstance.to(`user:${message.senderId}`).emit("new_private_message", message);
    }
}

export function emitPublicMessageToRoom(message: SerializedMessage) {
    if (!ioInstance) return;
    const roomName = `public:${message.room ?? DEFAULT_PUBLIC_ROOM}`;
    ioInstance.to(roomName).emit("new_public_message", message);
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
        const defaultPublicSocketRoom = `public:${DEFAULT_PUBLIC_ROOM}`;

        void socket.join(personalRoom);
        void socket.join(defaultPublicSocketRoom);

        const prevCount = activeUserConnections.get(userId) ?? 0;
        activeUserConnections.set(userId, prevCount + 1);
        if (prevCount === 0) {
            socket.broadcast.emit("user_online", {
                userId,
                timestamp: new Date().toISOString()
            });
        }

        const handlePrivateSend = async (
            payload: SendMessagePayload,
            ack?: SendMessageAck
        ) => {
            try {
                const rawReceiverId = payload?.receiverId ?? payload?.to;
                const rawContent = payload?.content ?? payload?.message;

                if (typeof rawReceiverId !== "string" || !Types.ObjectId.isValid(rawReceiverId)) {
                    throw new Error("Valid receiverId is required for private messages");
                }

                const saved = await chatService.sendPrivateMessage(
                    userId,
                    rawReceiverId,
                    rawContent
                );
                const serialized = serializeMessageDocument(saved);

                // Strictly targeted to receiver's personal room (never io.emit for private messages)
                io.to(`user:${serialized.receiverId}`).emit("new_message", serialized);
                io.to(`user:${serialized.receiverId}`).emit("new_private_message", serialized);
                socket.to(personalRoom).emit("new_message", serialized);
                socket.to(personalRoom).emit("new_private_message", serialized);
                socket.emit("message_sent", serialized);
                ack?.({ success: true, data: serialized });
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Failed to send private message";
                socket.emit("chat_error", { message });
                ack?.({ success: false, error: message });
            }
        };

        const handlePublicSend = async (
            payload: SendPublicMessagePayload,
            ack?: SendMessageAck
        ) => {
            try {
                const rawContent = payload?.content ?? payload?.message;
                const room = chatService.normalizePublicRoom(payload?.room);
                const publicSocketRoom = `public:${room}`;

                // Ensure sender is joined to the public room they are posting into
                void socket.join(publicSocketRoom);

                const saved = await chatService.sendPublicMessage(userId, rawContent, room);
                const serialized = serializeMessageDocument(saved);

                io.to(publicSocketRoom).emit("new_public_message", serialized);
                socket.emit("public_message_sent", serialized);
                ack?.({ success: true, data: serialized });
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Failed to send public message";
                socket.emit("chat_error", { message });
                ack?.({ success: false, error: message });
            }
        };

        socket.on("send_message", async (payload, ack) => {
            const wantsPublic =
                payload?.type === "public" ||
                payload?.isPublic === true;

            if (wantsPublic) {
                await handlePublicSend(payload, ack);
                return;
            }
            await handlePrivateSend(payload, ack);
        });

        socket.on("send_private_message", async (payload, ack) => {
            await handlePrivateSend(payload, ack);
        });

        socket.on("send_public_message", async (payload, ack) => {
            await handlePublicSend(payload, ack);
        });

        socket.on("join_public_room", (payload, ack) => {
            try {
                const room = chatService.normalizePublicRoom(payload?.room);
                const socketRoom = `public:${room}`;
                void socket.join(socketRoom);
                socket.to(socketRoom).emit("public_room_user_joined", {
                    userId,
                    room,
                    timestamp: new Date().toISOString()
                });
                ack?.({ success: true, room });
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Invalid room name";
                socket.emit("chat_error", { message });
                ack?.({ success: false, error: message });
            }
        });

        socket.on("leave_public_room", (payload, ack) => {
            try {
                const room = chatService.normalizePublicRoom(payload?.room);
                const socketRoom = `public:${room}`;
                void socket.leave(socketRoom);
                socket.to(socketRoom).emit("public_room_user_left", {
                    userId,
                    room,
                    timestamp: new Date().toISOString()
                });
                ack?.({ success: true, room });
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Invalid room name";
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

        socket.on("public_typing", (payload) => {
            try {
                const room = chatService.normalizePublicRoom(payload?.room);
                const isTyping =
                    typeof payload?.isTyping === "boolean" ? payload.isTyping : true;
                socket.to(`public:${room}`).emit("user_public_typing", {
                    userId,
                    senderId: userId,
                    room,
                    isTyping
                });
            } catch {
                // Ignore invalid room names on typing indicator
            }
        });

        socket.on("stop_public_typing", (payload) => {
            try {
                const room = chatService.normalizePublicRoom(payload?.room);
                socket.to(`public:${room}`).emit("user_public_typing", {
                    userId,
                    senderId: userId,
                    room,
                    isTyping: false
                });
            } catch {
                // Ignore invalid room names on typing indicator
            }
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
