import { injectable } from "tsyringe";
import { Types } from "mongoose";
import { INotification, Notification } from "../model/notification.model";

@injectable()
export class NotificationRepository {
    create(data: INotification) {
        const seenState = data.is_seen ?? data.is_read ?? false;
        return Notification.create({
            ...data,
            is_seen: seenState,
            is_read: seenState
        });
    }

    findForRecipient(recipientId: Types.ObjectId) {
        return Notification.find({ recipient_id: recipientId })
            .sort({ created_at: -1 })
            .lean();
    }

    countUnseen(recipientId: Types.ObjectId) {
        return Notification.countDocuments({
            recipient_id: recipientId,
            is_seen: false
        });
    }

    markAsSeen(notificationId: Types.ObjectId, recipientId: Types.ObjectId) {
        return Notification.findOneAndUpdate(
            {
                recipient_id: recipientId,
                $or: [{ _id: notificationId }, { notification_id: notificationId }]
            },
            { $set: { is_seen: true, is_read: true } },
            { new: true }
        );
    }

    markAsRead(notificationId: Types.ObjectId, recipientId: Types.ObjectId) {
        return this.markAsSeen(notificationId, recipientId);
    }

    async markAllAsSeen(recipientId: Types.ObjectId) {
        const result = await Notification.updateMany(
            {
                recipient_id: recipientId,
                $or: [{ is_seen: false }, { is_read: false }]
            },
            { $set: { is_seen: true, is_read: true } }
        );
        return result.modifiedCount;
    }

    markAllAsRead(recipientId: Types.ObjectId) {
        return this.markAllAsSeen(recipientId);
    }

    deleteOneForRecipient(notificationId: Types.ObjectId, recipientId: Types.ObjectId) {
        return Notification.findOneAndDelete({
            recipient_id: recipientId,
            $or: [{ _id: notificationId }, { notification_id: notificationId }]
        });
    }

    async deleteAllForRecipient(recipientId: Types.ObjectId) {
        const result = await Notification.deleteMany({ recipient_id: recipientId });
        return result.deletedCount;
    }

    async deleteByTargetIds(targetIds: Types.ObjectId[]) {
        if (targetIds.length === 0) return 0;
        const result = await Notification.deleteMany({
            target_id: { $in: targetIds }
        });
        return result.deletedCount;
    }
}
