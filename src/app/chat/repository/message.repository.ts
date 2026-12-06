import { Types } from "mongoose";
import { injectable } from "tsyringe";
import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { IMessage, Message } from "../model/message.model";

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

    async markConversationAsSeen(receiverId: Types.ObjectId, senderId: Types.ObjectId) {
        const result = await Message.updateMany(
            { senderId, receiverId, isSeen: false },
            { $set: { isSeen: true } }
        );
        return result.modifiedCount;
    }
}
