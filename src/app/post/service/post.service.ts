import { Types } from "mongoose";
import { AppError } from "../../../lib/error/error";
import { PostRepository } from "../repository/post.repository";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../lib/di/tokens";

@injectable()
export class PostService {
    constructor(
        @inject(TOKENS.postRepository) private readonly postRepository: PostRepository
    ) {}

    private getObjectId(id: string, label = "Post") {
        if (!Types.ObjectId.isValid(id)) throw new AppError(`Invalid ${label} ID`, 400);
        return new Types.ObjectId(id);
    }

    createPost = async (userId: string, data: Record<string, unknown>) => {
        if (!data || typeof data.content !== "string") {
            throw new AppError("Post content is required", 400);
        }
        const content = data.content.trim();
        if (content.length < 1 || content.length > 1000) {
            throw new AppError("Post content must be between 1 and 1000 characters", 400);
        }

        let allowsComments = true;
        if ("allowsComments" in data) {
            if (typeof data.allowsComments !== "boolean") {
                throw new AppError("allowsComments must be a boolean", 400);
            }
            allowsComments = data.allowsComments;
        }

        return this.postRepository.create({
            content,
            userId: this.getObjectId(userId, "User"),
            commentsCount: 0,
            reactionsCount: 0,
            allowsComments,
            isDeleted: false
        });
    };

    getMyPosts = async (userId: string) =>
        this.postRepository.findByUser(this.getObjectId(userId, "User"));

    getPost = async (postId: string) => {
        const post = await this.postRepository.getOne({
            _id: this.getObjectId(postId),
            isDeleted: false
        });
        if (!post) throw new AppError("Post not found", 404);
        return post;
    };

    updatePost = async (userId: string, postId: string, data: Record<string, unknown>) => {
        const ownerId = this.getObjectId(userId, "User");
        const id = this.getObjectId(postId);
        const existingPost = await this.postRepository.getOne({_id:id, isDeleted:false});
        if (!existingPost) throw new AppError("Post not found", 404);
        if (!existingPost.userId.equals(ownerId)) {
            throw new AppError("You can only update your own posts", 403);
        }

        const update: {content?: string; allowsComments?: boolean} = {};
        if ("content" in data) {
            if (typeof data.content !== "string") throw new AppError("Invalid post content", 400);
            const content = data.content.trim();
            if (content.length < 1 || content.length > 1000) {
                throw new AppError("Post content must be between 1 and 1000 characters", 400);
            }
            update.content = content;
        }
        if ("allowsComments" in data) {
            if (typeof data.allowsComments !== "boolean") {
                throw new AppError("allowsComments must be a boolean", 400);
            }
            update.allowsComments = data.allowsComments;
        }
        if (Object.keys(update).length === 0) {
            throw new AppError("No post fields to update", 400);
        }

        const post = await this.postRepository.update(
            {_id:id, isDeleted:false},
            update,
            {new:true, runValidators:true}
        );
        if (!post) throw new AppError("Post not found", 404);
        return post;
    };

    deletePost = async (userId: string, postId: string) => {
        const ownerId = this.getObjectId(userId, "User");
        const id = this.getObjectId(postId);
        const existingPost = await this.postRepository.getOne({_id:id, isDeleted:false});
        if (!existingPost) throw new AppError("Post not found", 404);
        if (!existingPost.userId.equals(ownerId)) {
            throw new AppError("You can only delete your own posts", 403);
        }
        const post = await this.postRepository.update(
            {_id:id, isDeleted:false},
            {isDeleted:true},
            {new:true}
        );
        if (!post) throw new AppError("Post not found", 404);
        return post;
    };
}
