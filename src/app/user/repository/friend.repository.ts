import { Types } from "mongoose";
import { injectable } from "tsyringe";
import { Friend } from "../model/friend.model";

@injectable()
export class FriendRepository {
    areFriends(userId: Types.ObjectId, friendId: Types.ObjectId) {
        return Friend.exists({ userId, friendId });
    }

    async addFriendship(userId: Types.ObjectId, friendId: Types.ObjectId) {
        await Friend.bulkWrite([
            {
                updateOne: {
                    filter: { userId, friendId },
                    update: { $setOnInsert: { userId, friendId } },
                    upsert: true
                }
            },
            {
                updateOne: {
                    filter: { userId: friendId, friendId: userId },
                    update: { $setOnInsert: { userId: friendId, friendId: userId } },
                    upsert: true
                }
            }
        ]);
    }

    removeFriendship(userId: Types.ObjectId, friendId: Types.ObjectId) {
        return Friend.deleteMany({
            $or: [
                { userId, friendId },
                { userId: friendId, friendId: userId }
            ]
        });
    }

    getFriends(userId: Types.ObjectId) {
        return Friend.find({ userId })
            .select("userId friendId createdAt")
            .sort({ createdAt: -1 })
            .lean();
    }

    countFriends(userId: Types.ObjectId) {
        return Friend.countDocuments({ userId });
    }
}
