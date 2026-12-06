import { NextFunction, Request, Response } from "express";
import { AppError } from "../../../lib/error/error";
import { CommentService } from "../service/comment.service";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../lib/di/tokens";

@injectable()
export class CommentController {
    constructor(
        @inject(TOKENS.commentService) private readonly commentService: CommentService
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

    createComment = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const body = (req.body ?? {}) as Record<string, unknown>;
            const rawPostId = req.params.postId ?? body.postId ?? body.post_id;
            if (typeof rawPostId !== "string") {
                throw new AppError("Valid postId is required", 400);
            }

            const comment = await this.commentService.createComment(
                this.getUserId(req),
                rawPostId,
                body
            );
            res.status(201).json({
                message: "Comment created successfully",
                success: true,
                data: comment
            });
        } catch (error) {
            next(error);
        }
    };

    getPostComments = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const comments = await this.commentService.getPostComments(
                this.getParam(req, "postId")
            );
            res.json({ success: true, data: comments });
        } catch (error) {
            next(error);
        }
    };

    getComment = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const comment = await this.commentService.getComment(
                this.getParam(req, "commentId")
            );
            res.json({ success: true, data: comment });
        } catch (error) {
            next(error);
        }
    };

    getCommentReplies = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const replies = await this.commentService.getCommentReplies(
                this.getParam(req, "commentId")
            );
            res.json({ success: true, data: replies });
        } catch (error) {
            next(error);
        }
    };

    updateComment = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const comment = await this.commentService.updateComment(
                this.getUserId(req),
                this.getParam(req, "commentId"),
                req.body ?? {}
            );
            res.json({
                message: "Comment updated successfully",
                success: true,
                data: comment
            });
        } catch (error) {
            next(error);
        }
    };

    deleteComment = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.commentService.deleteComment(
                this.getUserId(req),
                this.getParam(req, "commentId")
            );
            res.json({
                message: "Comment deleted successfully",
                success: true,
                data: result
            });
        } catch (error) {
            next(error);
        }
    };
}
