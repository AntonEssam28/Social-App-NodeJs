import { Types } from "mongoose";
import { IComment, Comment } from "../model/comment.model";
import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { injectable } from "tsyringe";

@injectable()
export class CommentRepository extends AbstractRepository<IComment, typeof Comment> {
    constructor() {
        super(Comment);
    }

    findByPost(postId: Types.ObjectId) {
        return Comment.find({postId, isDeleted:false}).sort({createdAt:-1});
    }

    changeReactionsCount(commentId: Types.ObjectId, amount: number) {
        return Comment.findOneAndUpdate(
            {_id:commentId, isDeleted:false, ...(amount < 0 ? {reactionsCount:{$gt:0}} : {})},
            {$inc:{reactionsCount:amount}},
            {new:true}
        );
    }
}
