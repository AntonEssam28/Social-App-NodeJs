import { Router } from "express";
import { authGuard } from "../../lib/auth/authGuard";
import container from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import type { NotificationController } from "./controller/notification.controller";

export const notificationRouter = Router();
const notificationController = container.resolve<NotificationController>(
    TOKENS.notificationController
);

notificationRouter.use(authGuard);
notificationRouter.get("/", notificationController.getMyNotifications);
notificationRouter.patch("/seen-all", notificationController.markAllAsSeen);
notificationRouter.patch("/read-all", notificationController.markAllAsRead);
notificationRouter.patch("/:notificationId/seen", notificationController.markAsSeen);
notificationRouter.patch("/:notificationId/read", notificationController.markAsRead);
notificationRouter.delete("/:notificationId", notificationController.deleteNotification);
notificationRouter.delete("/", notificationController.deleteAllNotifications);
