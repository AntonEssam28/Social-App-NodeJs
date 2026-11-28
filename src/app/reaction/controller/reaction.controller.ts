import { NextFunction, Request, Response } from "express";
import { inject, injectable } from "tsyringe";
import { AppError } from "../../../lib/error/error";
import { TOKENS } from "../../../lib/di/tokens";
import { ReactionTargetModel } from "../model/reaction.model";
import { ReactionService } from "../service/reaction.service";

@injectable()
export class ReactionController {
    constructor(
        @inject(TOKENS.reactionService)
        private readonly reactionService: ReactionService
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

    addOrUpdateReaction = async (
        req: Request,
        res: Response,
        next: NextFunction,
        onModel: ReactionTargetModel
    ) => {
        try {
            const reaction = await this.reactionService.addOrUpdateReaction(
                this.getUserId(req),
                this.getParam(req, "targetId"),
                onModel,
                req.body?.type
            );
            res.json({ success: true, data: reaction });
        } catch (error) {
            next(error);
        }
    };

    removeReaction = async (
        req: Request,
        res: Response,
        next: NextFunction,
        onModel: ReactionTargetModel
    ) => {
        try {
            const result = await this.reactionService.removeReaction(
                this.getUserId(req),
                this.getParam(req, "targetId"),
                onModel
            );
            res.json({ success: true, data: result });
        } catch (error) {
            next(error);
        }
    };

    reactToPost = (req: Request, res: Response, next: NextFunction) =>
        this.addOrUpdateReaction(req, res, next, "Post");

    unreactToPost = (req: Request, res: Response, next: NextFunction) =>
        this.removeReaction(req, res, next, "Post");

    reactToComment = (req: Request, res: Response, next: NextFunction) =>
        this.addOrUpdateReaction(req, res, next, "Comment");

    unreactToComment = (req: Request, res: Response, next: NextFunction) =>
        this.removeReaction(req, res, next, "Comment");
}
