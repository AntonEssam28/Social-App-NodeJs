import { Types } from "mongoose";
import { IComment, Comment } from "../model/comment.model";
import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { injectable } from "tsyringe";

@injectable()
export class CommentRepository extends AbstractRepository<IComment, typeof Comment> {
    constructor() {
        super(Comment);
    }

    findMainByPost(postId: Types.ObjectId) {
        return Comment.find({ postId, parentId: null, isDeleted: false })
            .sort({ createdAt: -1 })
            .lean();
    }

    findRepliesByPost(postId: Types.ObjectId) {
        return Comment.find({ postId, parentId: { $ne: null }, isDeleted: false })
            .sort({ createdAt: 1 })
            .lean();
    }

    findRepliesByParent(parentId: Types.ObjectId) {
        return Comment.find({ parentId, isDeleted: false })
            .sort({ createdAt: 1 })
            .lean();
    }

    async findAllDescendantIds(rootCommentId: Types.ObjectId): Promise<Types.ObjectId[]> {
        const descendants: Types.ObjectId[] = [];
        let frontier: Types.ObjectId[] = [rootCommentId];

        while (frontier.length > 0) {
            const children = await Comment.find({
                parentId: { $in: frontier },
                isDeleted: false
            })
                .select("_id")
                .lean();

            const childIds = children.map((child) => child._id);
            if (childIds.length === 0) break;

            descendants.push(...childIds);
            frontier = childIds;
        }

        return descendants;
    }

    async cascadeSoftDelete(commentIds: Types.ObjectId[]): Promise<number> {
        if (commentIds.length === 0) return 0;
        const result = await Comment.updateMany(
            { _id: { $in: commentIds }, isDeleted: false },
            { $set: { isDeleted: true } }
        );
        return result.modifiedCount;
    }

    changeReactionsCount(commentId: Types.ObjectId, amount: number) {
        return Comment.findOneAndUpdate(
            { _id: commentId, isDeleted: false, ...(amount < 0 ? { reactionsCount: { $gt: 0 } } : {}) },
            { $inc: { reactionsCount: amount } },
            { new: true }
        );
    }
}
