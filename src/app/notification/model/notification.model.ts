import { model, Schema, Types } from "mongoose";

export type NotificationType = "follow" | "comment" | "reply" | "reaction" | "friend_request";

export interface INotification {
    notification_id?: Types.ObjectId;
    recipient_id: Types.ObjectId;
    sender_id: Types.ObjectId;
    type: NotificationType;
    target_id: Types.ObjectId;
    is_seen?: boolean;
    is_read?: boolean;
    created_at?: Date;
}

const schema = new Schema<INotification>(
    {
        notification_id: {
            type: Schema.Types.ObjectId,
            default: () => new Types.ObjectId(),
            required: true,
            unique: true
        },
        recipient_id: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        sender_id: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        type: {
            type: String,
            enum: ["follow", "comment", "reply", "reaction", "friend_request"],
            required: true
        },
        target_id: {
            type: Schema.Types.ObjectId,
            required: true
        },
        is_seen: {
            type: Boolean,
            default: false,
            required: true
        },
        is_read: {
            type: Boolean,
            default: false,
            required: true
        },
        created_at: {
            type: Date,
            default: Date.now,
            required: true
        }
    },
    { versionKey: false }
);

schema.index({ recipient_id: 1, created_at: -1 });
schema.index({ recipient_id: 1, is_seen: 1 });
schema.index({ target_id: 1 });

export const Notification = model<INotification>("Notification", schema);
