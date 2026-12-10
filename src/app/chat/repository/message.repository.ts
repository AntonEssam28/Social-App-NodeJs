import { Types } from "mongoose";
import { injectable } from "tsyringe";
import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { IMessage, Message } from "../model/message.model";

export interface ConversationRecord {
    partnerId: Types.ObjectId;
    lastMessage: IMessage & { _id: Types.ObjectId };
    unseenCount: number;
}

@injectable()
export class MessageRepository extends AbstractRepository<IMessage, typeof Message> {
    constructor() {
        super(Message);
    }

    getConversationHistory(
        userA: Types.ObjectId,
        userB: Types.ObjectId,
        limit = 50,
        offset = 0
    ) {
        return Message.find({
            type: { $ne: "public" },
            $or: [
                { senderId: userA, receiverId: userB },
                { senderId: userB, receiverId: userA }
            ]
        })
            .sort({ createdAt: 1 })
            .skip(Math.max(offset, 0))
            .limit(Math.min(Math.max(limit, 1), 200))
            .lean();
    }

    getPublicMessages(
        room = "global",
        excludedSenderIds: Types.ObjectId[] = [],
        limit = 50,
        offset = 0
    ) {
        return Message.find({
            type: "public",
            room,
            ...(excludedSenderIds.length > 0 ? { senderId: { $nin: excludedSenderIds } } : {})
        })
            .sort({ createdAt: 1 })
            .skip(Math.max(offset, 0))
            .limit(Math.min(Math.max(limit, 1), 200))
            .lean();
    }

    async getPublicRooms(): Promise<string[]> {
        const rooms = await Message.distinct("room", {
            type: "public",
            room: { $ne: null }
        });
        const unique = new Set<string>(["global"]);
        for (const room of rooms) {
            if (typeof room === "string" && room.trim()) {
                unique.add(room.trim());
            }
        }
        return Array.from(unique);
    }

    async getUserConversations(userId: Types.ObjectId): Promise<ConversationRecord[]> {
        return Message.aggregate<ConversationRecord>([
            {
                $match: {
                    type: { $ne: "public" },
                    receiverId: { $ne: null },
                    $or: [{ senderId: userId }, { receiverId: userId }]
                }
            },
            { $sort: { createdAt: -1 } },
            {
                $addFields: {
                    partnerId: {
                        $cond: [{ $eq: ["$senderId", userId] }, "$receiverId", "$senderId"]
                    },
                    isUnreadIncoming: {
                        $cond: [
                            {
                                $and: [
                                    { $eq: ["$receiverId", userId] },
                                    { $eq: ["$isSeen", false] }
                                ]
                            },
                            1,
                            0
                        ]
                    }
                }
            },
            {
                $group: {
                    _id: "$partnerId",
                    lastMessage: { $first: "$$ROOT" },
                    unseenCount: { $sum: "$isUnreadIncoming" }
                }
            },
            {
                $project: {
                    _id: 0,
                    partnerId: "$_id",
                    lastMessage: 1,
                    unseenCount: 1
                }
            },
            { $sort: { "lastMessage.createdAt": -1 } }
        ]);
    }

    async markConversationAsSeen(receiverId: Types.ObjectId, senderId: Types.ObjectId) {
        const result = await Message.updateMany(
            { type: { $ne: "public" }, senderId, receiverId, isSeen: false },
            { $set: { isSeen: true } }
        );
        return result.modifiedCount;
    }
}
