import { model, Schema, Types } from "mongoose";

export interface IBlacklist {
    userId: Types.ObjectId;
    blockedUserId: Types.ObjectId;
    createdAt?: Date;
}

const schema = new Schema<IBlacklist>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        blockedUserId: {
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

schema.index({ userId: 1, blockedUserId: 1 }, { unique: true });
schema.index({ blockedUserId: 1 });

export const Blacklist = model<IBlacklist>("Blacklist", schema);
