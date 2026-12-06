import { injectable } from "tsyringe";
import { Types } from "mongoose";
import { IReaction, Reaction, ReactionTargetModel, ReactionType } from "../model/reaction.model";

@injectable()
export class ReactionRepository {
    find(userId: Types.ObjectId, refId: Types.ObjectId, onModel: ReactionTargetModel) {
        return Reaction.findOne({ userId, refId, onModel });
    }

    findByTarget(refId: Types.ObjectId, onModel: ReactionTargetModel) {
        return Reaction.find({ refId, onModel }).sort({ createdAt: -1 }).lean();
    }

    create(data: IReaction) {
        return Reaction.create(data);
    }

    updateType(reactionId: Types.ObjectId, type: ReactionType) {
        return Reaction.findByIdAndUpdate(reactionId, { type }, { new: true, runValidators: true });
    }

    remove(userId: Types.ObjectId, refId: Types.ObjectId, onModel: ReactionTargetModel) {
        return Reaction.findOneAndDelete({ userId, refId, onModel });
    }
}
