import { Types } from "mongoose";
import { inject, injectable } from "tsyringe";
import { AppError } from "../../../lib/error/error";
import { TOKENS } from "../../../lib/di/tokens";
import { MessageRepository } from "../repository/message.repository";
import { UserRepository } from "../../user/repository/user.repository";
import { BlacklistRepository } from "../../user/repository/blacklist.repository";
import { userBlockedError, userNotExist } from "../../user/errors";

export const DEFAULT_PUBLIC_ROOM = "global";
const PUBLIC_ROOM_REGEX = /^[a-z0-9_-]{1,50}$/;

@injectable()
export class ChatService {
    constructor(
        @inject(TOKENS.messageRepository) private readonly messageRepository: MessageRepository,
        @inject(TOKENS.userRepository) private readonly userRepository: UserRepository,
        @inject(TOKENS.blacklistRepository) private readonly blacklistRepository: BlacklistRepository
    ) {}

    private getObjectId(id: string, label = "User") {
        if (!Types.ObjectId.isValid(id)) throw new AppError(`Invalid ${label} ID`, 400);
        return new Types.ObjectId(id);
    }

    private validateContent(rawContent: unknown): string {
        if (typeof rawContent !== "string") {
            throw new AppError("Message content is required", 400);
        }
        const content = rawContent.trim();
        if (content.length < 1 || content.length > 2000) {
            throw new AppError("Message content must be between 1 and 2000 characters", 400);
        }
        return content;
    }

    normalizePublicRoom(rawRoom?: unknown): string {
        if (rawRoom === undefined || rawRoom === null || rawRoom === "") {
            return DEFAULT_PUBLIC_ROOM;
        }
        if (typeof rawRoom !== "string") {
            throw new AppError("Room name must be a string", 400);
        }
        const normalized = rawRoom.trim().toLowerCase();
        if (!normalized) return DEFAULT_PUBLIC_ROOM;
        if (!PUBLIC_ROOM_REGEX.test(normalized)) {
            throw new AppError(
                "Room name must be 1-50 characters using letters, numbers, '-' or '_'",
                400
            );
        }
        return normalized;
    }

    sendPrivateMessage = async (
        senderUserId: string,
        receiverUserId: string,
        rawContent: unknown
    ) => {
        const senderId = this.getObjectId(senderUserId, "Sender");
        const receiverId = this.getObjectId(receiverUserId, "Receiver");

        if (senderId.equals(receiverId)) {
            throw new AppError("You cannot send a private message to yourself", 400);
        }

        const content = this.validateContent(rawContent);

        const receiver = await this.userRepository.getOne({ _id: receiverId });
        if (!receiver) throw userNotExist;

        if (await this.blacklistRepository.isBlockedBetween(senderId, receiverId)) {
            throw userBlockedError;
        }

        return this.messageRepository.create({
            type: "private",
            room: null,
            senderId,
            receiverId,
            content,
            isSeen: false
        });
    };

    sendMessage = this.sendPrivateMessage;

    sendPublicMessage = async (
        senderUserId: string,
        rawContent: unknown,
        rawRoom?: unknown
    ) => {
        const senderId = this.getObjectId(senderUserId, "Sender");
        const content = this.validateContent(rawContent);
        const room = this.normalizePublicRoom(rawRoom);

        const sender = await this.userRepository.getOne({ _id: senderId });
        if (!sender) throw userNotExist;

        return this.messageRepository.create({
            type: "public",
            room,
            senderId,
            receiverId: null,
            content,
            isSeen: true
        });
    };

    getMessageHistory = async (
        currentUserIdStr: string,
        withUserIdStr: string,
        limit = 50,
        offset = 0
    ) => {
        const currentUserId = this.getObjectId(currentUserIdStr, "User");
        const withUserId = this.getObjectId(withUserIdStr, "Target user");

        const targetUser = await this.userRepository.getOne({ _id: withUserId });
        if (!targetUser) throw userNotExist;

        if (
            !currentUserId.equals(withUserId) &&
            (await this.blacklistRepository.isBlockedBetween(currentUserId, withUserId))
        ) {
            throw userBlockedError;
        }

        return this.messageRepository.getConversationHistory(
            currentUserId,
            withUserId,
            limit,
            offset
        );
    };

    getPublicMessages = async (
        currentUserIdStr: string,
        rawRoom?: unknown,
        limit = 50,
        offset = 0
    ) => {
        const currentUserId = this.getObjectId(currentUserIdStr, "User");
        const room = this.normalizePublicRoom(rawRoom);
        const blockedIds = await this.blacklistRepository.getBlockedRelationUserIds(currentUserId);

        return this.messageRepository.getPublicMessages(room, blockedIds, limit, offset);
    };

    getPublicRooms = async () => {
        return this.messageRepository.getPublicRooms();
    };

    markConversationSeen = async (currentUserIdStr: string, senderUserIdStr: string) => {
        const receiverId = this.getObjectId(currentUserIdStr, "User");
        const senderId = this.getObjectId(senderUserIdStr, "Sender");
        return this.messageRepository.markConversationAsSeen(receiverId, senderId);
    };

    getConversations = async (currentUserIdStr: string) => {
        const currentUserId = this.getObjectId(currentUserIdStr, "User");
        const blockedIds = await this.blacklistRepository.getBlockedRelationUserIds(currentUserId);
        const blockedSet = new Set(blockedIds.map((id) => id.toString()));

        const records = await this.messageRepository.getUserConversations(currentUserId);
        return records.filter((record) => !blockedSet.has(record.partnerId.toString()));
    };
}
