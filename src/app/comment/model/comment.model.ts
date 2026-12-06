import { model, Schema, Types } from "mongoose";

export interface IComment {
    content: string;
    userId: Types.ObjectId;
    postId: Types.ObjectId;
    parentId?: Types.ObjectId | null;
    reactionsCount: number;
    isDeleted: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}

const schema = new Schema<IComment>(
    {
        content: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 1000
        },
        userId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        postId: {
            type: Schema.Types.ObjectId,
            ref: "Post",
            required: true
        },
        parentId: {
            type: Schema.Types.ObjectId,
            ref: "Comment",
            default: null
        },
        reactionsCount: {
            type: Number,
            default: 0
        },
        isDeleted: {
            type: Boolean,
            default: false
        }
    },
    { timestamps: true }
);

schema.index({ postId: 1, parentId: 1, isDeleted: 1, createdAt: -1 });
schema.index({ parentId: 1, isDeleted: 1, createdAt: 1 });

export const Comment = model<IComment>("Comment", schema);
