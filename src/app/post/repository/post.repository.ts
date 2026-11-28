import { IPost, Post } from './../model/post.model';
import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { Types } from "mongoose";
import { injectable } from "tsyringe";

@injectable()
export class PostRepository extends AbstractRepository<IPost, typeof Post>{
    constructor(){
        super(Post)
    }

    findByUser(userId: Types.ObjectId) {
        return Post.find({userId, isDeleted:false}).sort({createdAt:-1});
    }

    changeCommentsCount(postId: Types.ObjectId, amount: number) {
        return Post.findOneAndUpdate(
            {_id:postId, isDeleted:false, ...(amount < 0 ? {commentsCount:{$gt:0}} : {})},
            {$inc:{commentsCount:amount}},
            {new:true}
        );
    }

    changeReactionsCount(postId: Types.ObjectId, amount: number) {
        return Post.findOneAndUpdate(
            {_id:postId, isDeleted:false, ...(amount < 0 ? {reactionsCount:{$gt:0}} : {})},
            {$inc:{reactionsCount:amount}},
            {new:true}
        );
    }
}