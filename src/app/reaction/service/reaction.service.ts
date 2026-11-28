import { inject, injectable } from "tsyringe";
import { Types } from "mongoose";
import { AppError } from "../../../lib/error/error";
import { TOKENS } from "../../../lib/di/tokens";
import { CommentRepository } from "../../comment/repository/comment.repository";
import { NotificationRepository } from "../../notification/repository/notification.repository";
import { NotificationType } from "../../notification/model/notification.model";
import { PostRepository } from "../../post/repository/post.repository";
import { ReactionRepository } from "../repository/reaction.repository";
import {
    ReactionTargetModel,
    ReactionType
} from "../model/reaction.model";

@injectable()
export class ReactionService {
    constructor(
        @inject(TOKENS.reactionRepository)
        private readonly reactionRepository: ReactionRepository,
        @inject(TOKENS.postRepository)
        private readonly postRepository: PostRepository,
        @inject(TOKENS.commentRepository)
        private readonly commentRepository: CommentRepository,
        @inject(TOKENS.notificationRepository)
        private readonly notificationRepository: NotificationRepository
    ) {}

    private getObjectId(id: string, label: string) {
        if (!Types.ObjectId.isValid(id)) throw new AppError(`Invalid ${label} ID`, 400);
        return new Types.ObjectId(id);
    }

    private async getTarget(targetId: Types.ObjectId, onModel: ReactionTargetModel) {
        const target = onModel === "Post"
            ? await this.postRepository.getOne({ _id: targetId, isDeleted: false })
            : await this.commentRepository.getOne({ _id: targetId, isDeleted: false });
        if (!target) throw new AppError(`${onModel} not found`, 404);
        return target;
    }

    private changeReactionCount(targetId: Types.ObjectId, onModel: ReactionTargetModel, amount: number) {
        return onModel === "Post"
            ? this.postRepository.changeReactionsCount(targetId, amount)
            : this.commentRepository.changeReactionsCount(targetId, amount);
    }

    addOrUpdateReaction = async (
        userId: string,
        targetId: string,
        onModel: ReactionTargetModel,
        reactionType: unknown
    ) => {
        if (reactionType !== "Like" && reactionType !== "Love" &&
            reactionType !== "Care" && reactionType !== "Angry") {
            throw new AppError("Reaction type must be Like, Love, Care, or Angry", 400);
        }

        const senderId = this.getObjectId(userId, "User");
        const refId = this.getObjectId(targetId, onModel);
        const target = await this.getTarget(refId, onModel);
        const existingReaction = await this.reactionRepository.find(senderId, refId, onModel);
        if (existingReaction) {
            const reaction = await this.reactionRepository.updateType(
                existingReaction._id,
                reactionType as ReactionType
            );
            if (!reaction) throw new AppError("Reaction not found", 404);
            return reaction;
        }

        let reaction;
        try {
            reaction = await this.reactionRepository.create({
                userId: senderId,
                refId,
                onModel,
                type: reactionType as ReactionType
            });
        } catch (error) {
            if (error && typeof error === "object" && "code" in error && error.code === 11000) {
                const concurrentReaction = await this.reactionRepository.find(senderId, refId, onModel);
                if (!concurrentReaction) throw error;
                const updatedReaction = await this.reactionRepository.updateType(
                    concurrentReaction._id,
                    reactionType as ReactionType
                );
                if (!updatedReaction) throw new AppError("Reaction not found", 404);
                return updatedReaction;
            }
            throw error;
        }

        let updatedTarget;
        try {
            updatedTarget = await this.changeReactionCount(refId, onModel, 1);
        } catch (error) {
            await this.reactionRepository.remove(senderId, refId, onModel);
            throw error;
        }
        if (!updatedTarget) {
            await this.reactionRepository.remove(senderId, refId, onModel);
            throw new AppError(`${onModel} is no longer available`, 404);
        }

        if (!target.userId.equals(senderId)) {
            try {
                const notificationType: NotificationType = "reaction";
                await this.notificationRepository.create({
                    recipient_id: target.userId,
                    sender_id: senderId,
                    type: notificationType,
                    target_id: refId,
                    is_read: false
                });
            } catch (error) {
                await this.reactionRepository.remove(senderId, refId, onModel);
                await this.changeReactionCount(refId, onModel, -1);
                throw error;
            }
        }
        return reaction;
    };

    removeReaction = async (userId: string, targetId: string, onModel: ReactionTargetModel) => {
        const senderId = this.getObjectId(userId, "User");
        const refId = this.getObjectId(targetId, onModel);
        await this.getTarget(refId, onModel);
        const reaction = await this.reactionRepository.remove(senderId, refId, onModel);
        if (!reaction) throw new AppError("Reaction not found", 404);

        let updatedTarget;
        try {
            updatedTarget = await this.changeReactionCount(refId, onModel, -1);
        } catch (error) {
            await this.reactionRepository.create({
                userId: senderId,
                refId,
                onModel,
                type: reaction.type
            });
            throw error;
        }
        if (!updatedTarget) {
            await this.reactionRepository.create({
                userId: senderId,
                refId,
                onModel,
                type: reaction.type
            });
            throw new AppError(`${onModel} is no longer available`, 404);
        }
        return { removed: true };
    };
}
