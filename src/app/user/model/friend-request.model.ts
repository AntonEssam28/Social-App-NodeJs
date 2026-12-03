import { model, Schema, Types } from "mongoose";

export interface IFriendRequest {
    senderId: Types.ObjectId;
    receiverId: Types.ObjectId;
    createdAt?: Date;
}

const schema = new Schema<IFriendRequest>(
    {
        senderId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        receiverId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: { createdAt: true, updatedAt: false },
        versionKey: false
    }
);

schema.index({ senderId: 1, receiverId: 1 }, { unique: true });
schema.index({ receiverId: 1, createdAt: -1 });

export const FriendRequest = model<IFriendRequest>("FriendRequest", schema);
