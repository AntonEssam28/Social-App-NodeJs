import { NextFunction, Request, Response } from "express";
import { AppError } from "../../../lib/error/error";
import { PostService } from "../service/post.service";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../lib/di/tokens";

@injectable()
export class PostController {
    constructor(
        @inject(TOKENS.postService) private readonly postService: PostService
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

    createPost = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const post = await this.postService.createPost(this.getUserId(req), req.body ?? {});
            res.status(201).json({message:"Post created successfully", success:true, data:post});
        } catch (error) {
            next(error);
        }
    };

    getMyPosts = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const posts = await this.postService.getMyPosts(this.getUserId(req));
            res.json({success:true, data:posts});
        } catch (error) {
            next(error);
        }
    };

    getPost = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const post = await this.postService.getPost(this.getParam(req, "postId"));
            res.json({success:true, data:post});
        } catch (error) {
            next(error);
        }
    };

    updatePost = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const post = await this.postService.updatePost(
                this.getUserId(req),
                this.getParam(req, "postId"),
                req.body ?? {}
            );
            res.json({message:"Post updated successfully", success:true, data:post});
        } catch (error) {
            next(error);
        }
    };

    deletePost = async (req: Request, res: Response, next: NextFunction) => {
        try {
            await this.postService.deletePost(
                this.getUserId(req),
                this.getParam(req, "postId")
            );
            res.json({message:"Post deleted successfully", success:true});
        } catch (error) {
            next(error);
        }
    };
}
