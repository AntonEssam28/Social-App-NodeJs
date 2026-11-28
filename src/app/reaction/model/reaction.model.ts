import { model, Schema, Types } from "mongoose";

export type ReactionType = "Like" | "Love" | "Care" | "Angry";
export type ReactionTargetModel = "Post" | "Comment";

export interface IReaction {
    userId: Types.ObjectId;
    refId: Types.ObjectId;
    onModel: ReactionTargetModel;
    type: ReactionType;
    createdAt?: Date;
    updatedAt?: Date;
}

const schema = new Schema<IReaction>({
    userId: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    refId: {
        type: Schema.Types.ObjectId,
        required: true,
        refPath: "onModel"
    },
    onModel: {
        type: String,
        enum: ["Post", "Comment"],
        required: true
    },
    type: {
        type: String,
        enum: ["Like", "Love", "Care", "Angry"],
        required: true
    }
}, { timestamps: true });

schema.index({ userId: 1, refId: 1, onModel: 1 }, { unique: true });
schema.index({ refId: 1, onModel: 1, createdAt: -1 });

export const Reaction = model<IReaction>("Reaction", schema);
