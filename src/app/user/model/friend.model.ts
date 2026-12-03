import { model, Schema, Types } from "mongoose";

export interface IFriend {
    userId: Types.ObjectId;
    friendId: Types.ObjectId;
    createdAt?: Date;
}

const schema = new Schema<IFriend>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        friendId: {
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

schema.index({ userId: 1, friendId: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: -1 });

export const Friend = model<IFriend>("Friend", schema);
