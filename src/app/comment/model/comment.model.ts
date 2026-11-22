import { model, Schema, Types } from "mongoose";

export interface IComment {
    content: string;
    userId: Types.ObjectId;
    postId: Types.ObjectId;
    parentId?: Types.ObjectId;
    reactionsCount: number;
    isDeleted: boolean;
    createdAt?: Date;
    updatedAt?: Date;
}

const schema = new Schema<IComment>({
    content:{
        type:String,
        required:true,
        trim:true,
        minlength:1,
        maxlength:1000
    },
    userId:{
        type:Types.ObjectId,
        ref:"User",
        required:true
    },
    postId:{
        type:Types.ObjectId,
        ref:"Post",
        required:true
    },
    parentId:{
        type:Types.ObjectId,
        ref:"Comment",
        default:null
    },
    reactionsCount:{
        type:Number,
        default:0
    },
    isDeleted:{
        type:Boolean,
        default:false
    }
}, {timestamps:true});

export const Comment = model<IComment>("Comment", schema);
