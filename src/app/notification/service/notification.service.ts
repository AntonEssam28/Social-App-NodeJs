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

    getMyNotifications(userId: string) {
        return this.notificationRepository.findForRecipient(
            this.getObjectId(userId, "User")
        );
    }

    markAsRead(userId: string, notificationId: string) {
        return this.notificationRepository.markAsRead(
            this.getObjectId(notificationId, "Notification"),
            this.getObjectId(userId, "User")
        ).then((notification) => {
            if (!notification) throw new AppError("Notification not found", 404);
            return notification;
        });
    }

    async markAllAsRead(userId: string) {
        const modifiedCount = await this.notificationRepository.markAllAsRead(
            this.getObjectId(userId, "User")
        );
        return { modifiedCount };
    }
}
