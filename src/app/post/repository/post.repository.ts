import { IPost, Post } from "./../model/post.model";
import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { Types } from "mongoose";
import { injectable } from "tsyringe";

@injectable()
export class PostRepository extends AbstractRepository<IPost, typeof Post> {
    constructor() {
        super(Post);
    }

    findByUser(userId: Types.ObjectId) {
        return Post.find({ userId, isDeleted: false }).sort({ createdAt: -1 });
    }

    findFeedPosts(authorIds: Types.ObjectId[], limit = 20, offset = 0) {
        return Post.find({
            userId: { $in: authorIds },
            isDeleted: false
        })
            .sort({ createdAt: -1 })
            .skip(Math.max(offset, 0))
            .limit(Math.min(Math.max(limit, 1), 100));
    }

    async changeCommentsCount(postId: Types.ObjectId, amount: number) {
        if (amount >= 0) {
            return Post.findOneAndUpdate(
                { _id: postId, isDeleted: false },
                { $inc: { commentsCount: amount } },
                { new: true }
            );
        }

        const decremented = await Post.findOneAndUpdate(
            { _id: postId, isDeleted: false, commentsCount: { $gte: Math.abs(amount) } },
            { $inc: { commentsCount: amount } },
            { new: true }
        );
        if (decremented) return decremented;

        return Post.findOneAndUpdate(
            { _id: postId, isDeleted: false },
            { $set: { commentsCount: 0 } },
            { new: true }
        );
    }

    changeReactionsCount(postId: Types.ObjectId, amount: number) {
        return Post.findOneAndUpdate(
            { _id: postId, isDeleted: false, ...(amount < 0 ? { reactionsCount: { $gt: 0 } } : {}) },
            { $inc: { reactionsCount: amount } },
            { new: true }
        );
    }
}
