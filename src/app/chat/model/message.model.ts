import { model, Schema, Types } from "mongoose";

export type MessageScope = "private" | "public";

export interface IMessage {
    type: MessageScope;
    room?: string | null;
    senderId: Types.ObjectId;
    receiverId?: Types.ObjectId | null;
    content: string;
    isSeen: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}

const schema = new Schema<IMessage>(
    {
        type: {
            type: String,
            enum: ["private", "public"],
            default: "private",
            required: true
        },
        room: {
            type: String,
            trim: true,
            default: null
        },
        senderId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        receiverId: {
            type: Schema.Types.ObjectId,
            ref: "User",
            default: null,
            required: function (this: IMessage) {
                return this.type === "private";
            }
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

schema.index({ type: 1, senderId: 1, receiverId: 1, createdAt: 1 });
schema.index({ type: 1, receiverId: 1, senderId: 1, createdAt: 1 });
schema.index({ type: 1, room: 1, createdAt: 1 });

export const Message = model<IMessage>("Message", schema);
