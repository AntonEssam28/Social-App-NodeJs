import { Types } from "mongoose";
import { AppError } from "../../../lib/error/error";
import { CommentRepository } from "../repository/comment.repository";
import { PostRepository } from "../../post/repository/post.repository";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../lib/di/tokens";
import { NotificationRepository } from "../../notification/repository/notification.repository";
import { IComment } from "../model/comment.model";

export type CommentNode = IComment & {
    _id: Types.ObjectId;
    replies: CommentNode[];
};

@injectable()
export class CommentService {
    constructor(
        @inject(TOKENS.commentRepository) private readonly commentRepository: CommentRepository,
        @inject(TOKENS.postRepository) private readonly postRepository: PostRepository,
        @inject(TOKENS.notificationRepository) private readonly notificationRepository: NotificationRepository
    ) {}

    private getObjectId(id: string, label = "Comment") {
        if (!Types.ObjectId.isValid(id)) throw new AppError(`Invalid ${label} ID`, 400);
        return new Types.ObjectId(id);
    }

    private buildReplyTree(
        roots: Array<IComment & { _id: Types.ObjectId }>,
        allReplies: Array<IComment & { _id: Types.ObjectId }>
    ): CommentNode[] {
        const childrenByParent = new Map<string, Array<IComment & { _id: Types.ObjectId }>>();
        for (const reply of allReplies) {
            if (!reply.parentId) continue;
            const key = reply.parentId.toString();
            const bucket = childrenByParent.get(key);
            if (bucket) {
                bucket.push(reply);
            } else {
                childrenByParent.set(key, [reply]);
            }
        }

        const attachReplies = (item: IComment & { _id: Types.ObjectId }): CommentNode => {
            const directReplies = childrenByParent.get(item._id.toString()) ?? [];
            return {
                ...item,
                replies: directReplies.map(attachReplies)
            };
        };

        return roots.map(attachReplies);
    }

    createComment = async (userId: string, postId: string, data: Record<string, unknown>) => {
        const postObjectId = this.getObjectId(postId, "Post");
        const post = await this.postRepository.getOne({ _id: postObjectId, isDeleted: false });
        if (!post) throw new AppError("Post not found", 404);
        if (post.allowsComments === false) {
            throw new AppError("Comments are disabled for this post", 403);
        }
        if (typeof data.content !== "string") {
            throw new AppError("Comment content is required", 400);
        }
        const content = data.content.trim();
        if (content.length < 1 || content.length > 1000) {
            throw new AppError("Comment content must be between 1 and 1000 characters", 400);
        }

        const rawParentId = data.parentId ?? data.parent_id;
        let parentId: Types.ObjectId | null = null;
        let notificationRecipientId = post.userId;

        if (rawParentId !== null && rawParentId !== undefined) {
            if (typeof rawParentId !== "string") throw new AppError("Invalid parentId", 400);
            parentId = this.getObjectId(rawParentId, "Parent comment");
            const parent = await this.commentRepository.getOne({
                _id: parentId,
                postId: postObjectId,
                isDeleted: false
            });
            if (!parent) throw new AppError("Parent comment not found", 404);
            notificationRecipientId = parent.userId;
        }

        const senderId = this.getObjectId(userId, "User");
        const comment = await this.commentRepository.create({
            content,
            userId: senderId,
            postId: postObjectId,
            parentId,
            reactionsCount: 0,
            isDeleted: false
        });

        let updatedPost;
        try {
            updatedPost = await this.postRepository.changeCommentsCount(postObjectId, 1);
        } catch (error) {
            await this.commentRepository.update(
                { _id: comment._id, isDeleted: false },
                { isDeleted: true },
                { new: true }
            );
            throw error;
        }
        if (!updatedPost) {
            await this.commentRepository.update(
                { _id: comment._id, isDeleted: false },
                { isDeleted: true },
                { new: true }
            );
            throw new AppError("Post is no longer available", 404);
        }

        if (!notificationRecipientId.equals(senderId)) {
            try {
                await this.notificationRepository.create({
                    recipient_id: notificationRecipientId,
                    sender_id: senderId,
                    type: parentId ? "reply" : "comment",
                    target_id: comment._id,
                    is_seen: false,
                    is_read: false
                });
            } catch (error) {
                await this.commentRepository.update(
                    { _id: comment._id, isDeleted: false },
                    { isDeleted: true },
                    { new: true }
                );
                try {
                    await this.postRepository.changeCommentsCount(postObjectId, -1);
                } catch (rollbackError) {
                    throw new AggregateError(
                        [error, rollbackError],
                        "Could not roll back comment and notification writes"
                    );
                }
                throw error;
            }
        }
        return comment;
    };

    getPostComments = async (postId: string) => {
        const postObjectId = this.getObjectId(postId, "Post");
        const post = await this.postRepository.getOne({ _id: postObjectId, isDeleted: false });
        if (!post) throw new AppError("Post not found", 404);

        const [mainComments, replies] = await Promise.all([
            this.commentRepository.findMainByPost(postObjectId),
            this.commentRepository.findRepliesByPost(postObjectId)
        ]);

        return this.buildReplyTree(mainComments, replies);
    };

    getComment = async (commentId: string) => {
        const id = this.getObjectId(commentId);
        const comment = await this.commentRepository.getOne({
            _id: id,
            isDeleted: false
        });
        if (!comment) throw new AppError("Comment not found", 404);

        const allReplies = await this.commentRepository.findRepliesByPost(comment.postId);
        const [node] = this.buildReplyTree([comment.toObject()], allReplies);
        return node;
    };

    getCommentReplies = async (commentId: string) => {
        const id = this.getObjectId(commentId);
        const comment = await this.commentRepository.getOne({
            _id: id,
            isDeleted: false
        });
        if (!comment) throw new AppError("Comment not found", 404);

        const directReplies = await this.commentRepository.findRepliesByParent(id);
        const allReplies = await this.commentRepository.findRepliesByPost(comment.postId);
        return this.buildReplyTree(directReplies, allReplies);
    };

    updateComment = async (userId: string, commentId: string, data: Record<string, unknown>) => {
        const ownerId = this.getObjectId(userId, "User");
        const id = this.getObjectId(commentId);
        const existingComment = await this.commentRepository.getOne({ _id: id, isDeleted: false });
        if (!existingComment) throw new AppError("Comment not found", 404);
        if (!existingComment.userId.equals(ownerId)) {
            throw new AppError("You can only update your own comments", 403);
        }
        if (typeof data.content !== "string") {
            throw new AppError("Comment content is required", 400);
        }
        const content = data.content.trim();
        if (content.length < 1 || content.length > 1000) {
            throw new AppError("Comment content must be between 1 and 1000 characters", 400);
        }

        const comment = await this.commentRepository.update(
            { _id: id, isDeleted: false },
            { content },
            { new: true, runValidators: true }
        );
        if (!comment) throw new AppError("Comment not found", 404);
        return comment;
    };

    deleteComment = async (userId: string, commentId: string) => {
        const currentUserId = this.getObjectId(userId, "User");
        const id = this.getObjectId(commentId);
        const comment = await this.commentRepository.getOne({ _id: id, isDeleted: false });
        if (!comment) throw new AppError("Comment not found", 404);

        const post = await this.postRepository.getOne({ _id: comment.postId, isDeleted: false });
        if (!post) throw new AppError("Post not found", 404);
        const isCommentOwner = comment.userId.equals(currentUserId);
        const isPostOwner = post.userId.equals(currentUserId);
        if (!isCommentOwner && !isPostOwner) {
            throw new AppError("You can only delete your own comments or comments on your posts", 403);
        }

        const descendantIds = await this.commentRepository.findAllDescendantIds(id);
        const allIdsToDelete = [id, ...descendantIds];

        const deletedCount = await this.commentRepository.cascadeSoftDelete(allIdsToDelete);
        if (deletedCount > 0) {
            await this.postRepository.changeCommentsCount(post._id, -deletedCount);
        }
        await this.notificationRepository.deleteByTargetIds(allIdsToDelete);

        return { deletedCount };
    };
}
