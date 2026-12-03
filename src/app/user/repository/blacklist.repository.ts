import { Types } from "mongoose";
import { injectable } from "tsyringe";
import { Blacklist } from "../model/blacklist.model";

@injectable()
export class BlacklistRepository {
    isBlocked(userId: Types.ObjectId, blockedUser: Types.ObjectId) {
        return Blacklist.exists({ userId, blockedUser });
    }

    isBlockedBetween(userA: Types.ObjectId, userB: Types.ObjectId) {
        return Blacklist.exists({
            $or: [
                { userId: userA, blockedUser: userB },
                { userId: userB, blockedUser: userA }
            ]
        });
    }

    blockUser(userId: Types.ObjectId, blockedUser: Types.ObjectId) {
        return Blacklist.findOneAndUpdate(
            { userId, blockedUser },
            { $setOnInsert: { userId, blockedUser } },
            { upsert: true, new: true }
        );
    }

    unblockUser(userId: Types.ObjectId, blockedUser: Types.ObjectId) {
        return Blacklist.findOneAndDelete({ userId, blockedUser });
    }

    getBlockedUsers(userId: Types.ObjectId) {
        return Blacklist.find({ userId })
            .select("userId blockedUser createdAt")
            .sort({ createdAt: -1 })
            .lean();
    }

    async getBlockedRelationUserIds(userId: Types.ObjectId) {
        const records = await Blacklist.find({
            $or: [{ userId }, { blockedUser: userId }]
        })
            .select("userId blockedUser")
            .lean();

        return records.map((record) =>
            record.userId.equals(userId) ? record.blockedUser : record.userId
        );
    }
}
