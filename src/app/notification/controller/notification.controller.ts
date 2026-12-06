import { NextFunction, Request, Response } from "express";
import { inject, injectable } from "tsyringe";
import { AppError } from "../../../lib/error/error";
import { TOKENS } from "../../../lib/di/tokens";
import { NotificationService } from "../service/notification.service";

@injectable()
export class NotificationController {
    constructor(
        @inject(TOKENS.notificationService)
        private readonly notificationService: NotificationService
    ) {}

    private getUserId(req: Request) {
        const userId = req.user?.id;
        if (!userId) throw new AppError("Authentication required", 401);
        return userId;
    }

    private getParam(req: Request, name: string) {
        const value = req.params[name];
        if (typeof value !== "string") throw new AppError(`Invalid ${name}`, 400);
        return value;
    }

    getMyNotifications = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.notificationService.getMyNotifications(
                this.getUserId(req)
            );
            res.json({
                success: true,
                unseenCount: result.unseenCount,
                data: result
            });
        } catch (error) {
            next(error);
        }
    };

    markAsSeen = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const notification = await this.notificationService.markAsSeen(
                this.getUserId(req),
                this.getParam(req, "notificationId")
            );
            res.json({
                message: "Notification marked as seen",
                success: true,
                data: notification
            });
        } catch (error) {
            next(error);
        }
    };

    markAsRead = this.markAsSeen;

    markAllAsSeen = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.notificationService.markAllAsSeen(this.getUserId(req));
            res.json({
                message: "All notifications marked as seen",
                success: true,
                data: result
            });
        } catch (error) {
            next(error);
        }
    };

    markAllAsRead = this.markAllAsSeen;

    deleteNotification = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.notificationService.deleteNotification(
                this.getUserId(req),
                this.getParam(req, "notificationId")
            );
            res.json({
                message: "Notification deleted successfully",
                success: true,
                data: result
            });
        } catch (error) {
            next(error);
        }
    };

    deleteAllNotifications = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.notificationService.deleteAllNotifications(
                this.getUserId(req)
            );
            res.json({
                message: "All notifications deleted successfully",
                success: true,
                data: result
            });
        } catch (error) {
            next(error);
        }
    };
}
