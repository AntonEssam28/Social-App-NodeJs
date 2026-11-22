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
}
