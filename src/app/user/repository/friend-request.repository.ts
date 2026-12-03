import { Types } from "mongoose";
import { injectable } from "tsyringe";
import { FriendRequest } from "../model/friend-request.model";

@injectable()
export class FriendRequestRepository {
    find(senderId: Types.ObjectId, receiverId: Types.ObjectId) {
        return FriendRequest.findOne({ senderId, receiverId }).lean();
    }

    create(senderId: Types.ObjectId, receiverId: Types.ObjectId) {
        return FriendRequest.create({ senderId, receiverId });
    }

    getIncomingRequests(receiverId: Types.ObjectId) {
        return FriendRequest.find({ receiverId })
            .select("senderId receiverId createdAt")
            .sort({ createdAt: -1 })
            .lean();
    }

    getOutgoingRequests(senderId: Types.ObjectId) {
        return FriendRequest.find({ senderId })
            .select("senderId receiverId createdAt")
            .sort({ createdAt: -1 })
            .lean();
    }

    removeRequest(senderId: Types.ObjectId, receiverId: Types.ObjectId) {
        return FriendRequest.findOneAndDelete({ senderId, receiverId });
    }

    removeBetween(userA: Types.ObjectId, userB: Types.ObjectId) {
        return FriendRequest.deleteMany({
            $or: [
                { senderId: userA, receiverId: userB },
                { senderId: userB, receiverId: userA }
            ]
        });
    }
}
