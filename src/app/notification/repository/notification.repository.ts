import { injectable } from "tsyringe";
import { Types } from "mongoose";
import { INotification, Notification } from "../model/notification.model";

@injectable()
export class NotificationRepository {
    create(data: INotification) {
        return Notification.create(data);
    }

    findForRecipient(recipientId: Types.ObjectId) {
        return Notification.find({ recipient_id: recipientId })
            .sort({ created_at: -1 });
    }

    markAsRead(notificationId: Types.ObjectId, recipientId: Types.ObjectId) {
        return Notification.findOneAndUpdate(
            { notification_id: notificationId, recipient_id: recipientId },
            { is_read: true },
            { new: true }
        );
    }

    async markAllAsRead(recipientId: Types.ObjectId) {
        const result = await Notification.updateMany(
            { recipient_id: recipientId, is_read: false },
            { is_read: true }
        );
        return result.modifiedCount;
    }
}
