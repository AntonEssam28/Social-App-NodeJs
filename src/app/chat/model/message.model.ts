import { model, Schema, Types } from "mongoose";

export interface IMessage {
    senderId: Types.ObjectId;
    receiverId: Types.ObjectId;
    content: string;
    isSeen: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}

const schema = new Schema<IMessage>(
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
        },
        content: {
            type: String,
            required: true,
            trim: true,
            minlength: 1,
            maxlength: 2000
        },
        isSeen: {
            type: Boolean,
            default: false,
            required: true
        }
    },
    { timestamps: true }
);

schema.index({ senderId: 1, receiverId: 1, createdAt: 1 });
schema.index({ receiverId: 1, senderId: 1, createdAt: 1 });

export const Message = model<IMessage>("Message", schema);
