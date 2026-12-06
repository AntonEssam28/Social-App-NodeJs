import { injectable, inject } from "tsyringe";
import { Types } from "mongoose";
import { AppError } from "../../../lib/error/error";
import { TOKENS } from "../../../lib/di/tokens";
import { NotificationRepository } from "../repository/notification.repository";

@injectable()
export class NotificationService {
    constructor(
        @inject(TOKENS.notificationRepository)
        private readonly notificationRepository: NotificationRepository
    ) {}

    private getObjectId(id: string, label: string) {
        if (!Types.ObjectId.isValid(id)) throw new AppError(`Invalid ${label} ID`, 400);
        return new Types.ObjectId(id);
    }

    async getMyNotifications(userId: string) {
        const recipientId = this.getObjectId(userId, "User");
        const [notifications, unseenCount] = await Promise.all([
            this.notificationRepository.findForRecipient(recipientId),
            this.notificationRepository.countUnseen(recipientId)
        ]);
        return { notifications, unseenCount };
    }

    async markAsSeen(userId: string, notificationId: string) {
        const notification = await this.notificationRepository.markAsSeen(
            this.getObjectId(notificationId, "Notification"),
            this.getObjectId(userId, "User")
        );
        if (!notification) throw new AppError("Notification not found", 404);
        return notification;
    }

    markAsRead(userId: string, notificationId: string) {
        return this.markAsSeen(userId, notificationId);
    }

    async markAllAsSeen(userId: string) {
        const modifiedCount = await this.notificationRepository.markAllAsSeen(
            this.getObjectId(userId, "User")
        );
        return { modifiedCount };
    }

    markAllAsRead(userId: string) {
        return this.markAllAsSeen(userId);
    }

    async deleteNotification(userId: string, notificationId: string) {
        const deleted = await this.notificationRepository.deleteOneForRecipient(
            this.getObjectId(notificationId, "Notification"),
            this.getObjectId(userId, "User")
        );
        if (!deleted) throw new AppError("Notification not found", 404);
        return { deleted: true };
    }

    async deleteAllNotifications(userId: string) {
        const deletedCount = await this.notificationRepository.deleteAllForRecipient(
            this.getObjectId(userId, "User")
        );
        return { deletedCount };
    }
}
