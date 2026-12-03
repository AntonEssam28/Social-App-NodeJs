import { Types } from "mongoose";
import { injectable } from "tsyringe";
import { Blacklist } from "../model/blacklist.model";

@injectable()
export class BlacklistRepository {
    isBlocked(userId: Types.ObjectId, blockedUserId: Types.ObjectId) {
        return Blacklist.exists({ userId, blockedUserId });
    }

    isBlockedBetween(userA: Types.ObjectId, userB: Types.ObjectId) {
        return Blacklist.exists({
            $or: [
                { userId: userA, blockedUserId: userB },
                { userId: userB, blockedUserId: userA }
            ]
        });
    }

    blockUser(userId: Types.ObjectId, blockedUserId: Types.ObjectId) {
        return Blacklist.findOneAndUpdate(
            { userId, blockedUserId },
            { $setOnInsert: { userId, blockedUserId } },
            { upsert: true, new: true }
        );
    }

    unblockUser(userId: Types.ObjectId, blockedUserId: Types.ObjectId) {
        return Blacklist.findOneAndDelete({ userId, blockedUserId });
    }

    getBlockedUsers(userId: Types.ObjectId) {
        return Blacklist.find({ userId })
            .select("blockedUserId createdAt")
            .sort({ createdAt: -1 })
            .lean();
    }

    async getBlockedRelationUserIds(userId: Types.ObjectId) {
        const records = await Blacklist.find({
            $or: [{ userId }, { blockedUserId: userId }]
        })
            .select("userId blockedUserId")
            .lean();

        return records.map((record) =>
            record.userId.equals(userId) ? record.blockedUserId : record.userId
        );
    }
}
