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
            const notifications = await this.notificationService.getMyNotifications(
                this.getUserId(req)
            );
            res.json({ success: true, data: notifications });
        } catch (error) {
            next(error);
        }
    };

    markAsRead = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const notification = await this.notificationService.markAsRead(
                this.getUserId(req),
                this.getParam(req, "notificationId")
            );
            res.json({ success: true, data: notification });
        } catch (error) {
            next(error);
        }
    };

    markAllAsRead = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.notificationService.markAllAsRead(this.getUserId(req));
            res.json({ success: true, data: result });
        } catch (error) {
            next(error);
        }
    };
}
