import { model, Schema, Types } from "mongoose";

export interface IBlacklist {
    userId: Types.ObjectId;
    blockedUser: Types.ObjectId;
    createdAt?: Date;
}

const schema = new Schema<IBlacklist>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        blockedUser: {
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

schema.index({ userId: 1, blockedUser: 1 }, { unique: true });
schema.index({ blockedUser: 1 });

export const Blacklist = model<IBlacklist>("Blacklist", schema);
