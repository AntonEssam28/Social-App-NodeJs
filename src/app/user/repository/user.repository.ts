import {IUser} from "../interface/user.interface";
import {User, UserDocument} from "../model/user.model";
import {AbstractRepository} from "../../../lib/db/abstract.repository";
import { HydratedDocument, Types } from "mongoose";
import { injectable } from "tsyringe";


//T>>IUser
//model>>User

@injectable()

export class UserRepository extends AbstractRepository<IUser, typeof User>{

    constructor(){
        super(User)
    }
    async findByEmail(email:string):Promise<UserDocument| null>{
        return User.findOne({email:email})
    }

    searchByUserName(query:string,excludeUserId:Types.ObjectId,excludedIds:Types.ObjectId[] = []){
        return User.find({
            _id: {$nin:[excludeUserId,...excludedIds]},
            userName: {$regex:query,$options:"i"}
        })
            .select("_id userName profilePicturePath isPrivate")
            .limit(20)
            .lean();
    }

    findBasicProfiles(userIds:Types.ObjectId[]){
        return User.find({_id:{$in:userIds}})
            .select("_id userName profilePicturePath")
            .lean();
    }
}
