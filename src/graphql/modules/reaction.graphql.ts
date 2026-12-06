import { GraphQLError } from "graphql";
import { Types } from "mongoose";
import { ReactionType } from "../../app/reaction/model/reaction.model";
import { requireAuth, requireValidObjectId } from "../context";
import {
    AnyRecord,
    canViewerAccessUserContent,
    resolveId,
    ResolverMap,
    runWithErrorMapping,
    toIsoDate
} from "./common.graphql";

export const reactionTypeDefs = `#graphql
enum ReactionType {
    Like
    Love
    Care
    Angry
}

type Reaction {
    id: ID!
    userId: ID!
    refId: ID!
    onModel: String!
    type: ReactionType!
    user: User
    createdAt: String!
    updatedAt: String
}
`;

export const reactionQueryFields = `#graphql
    postReactions(postId: ID!): [Reaction!]!
    commentReactions(commentId: ID!): [Reaction!]!
`;

export const reactionMutationFields = `#graphql
    reactToPost(postId: ID!, type: ReactionType!): Reaction!
    unreactToPost(postId: ID!): ActionResult!
    reactToComment(commentId: ID!, type: ReactionType!): Reaction!
    unreactToComment(commentId: ID!): ActionResult!
`;

export const reactionResolvers: ResolverMap = {
    Query: {
        postReactions: (_parent, args: { postId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const viewerId = requireValidObjectId(authUser.id, "User ID");
                const postId = requireValidObjectId(args.postId, "postId");

                const post = await context.repositories.postRepository.getOne({
                    _id: postId,
                    isDeleted: false
                });
                if (!post) {
                    throw new GraphQLError("Post not found", {
                        extensions: { code: "NOT_FOUND", statusCode: 404 }
                    });
                }

                const canAccess = await canViewerAccessUserContent(viewerId, post.userId, context);
                if (!canAccess) {
                    throw new GraphQLError("You do not have permission to view reactions", {
                        extensions: { code: "FORBIDDEN", statusCode: 403 }
                    });
                }

                return context.repositories.reactionRepository.findByTarget(postId, "Post");
            }),

        commentReactions: (_parent, args: { commentId: string }, context) =>
            runWithErrorMapping(async () => {
                requireAuth(context);
                const commentId = requireValidObjectId(args.commentId, "commentId");
                const comment = await context.repositories.commentRepository.getOne({
                    _id: commentId,
                    isDeleted: false
                });
                if (!comment) {
                    throw new GraphQLError("Comment not found", {
                        extensions: { code: "NOT_FOUND", statusCode: 404 }
                    });
                }
                return context.repositories.reactionRepository.findByTarget(commentId, "Comment");
            })
    },

    Mutation: {
        reactToPost: (_parent, args: { postId: string; type: ReactionType }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.postId, "postId");
                const reaction = await context.services.reactionService.addOrUpdateReaction(
                    authUser.id,
                    args.postId,
                    "Post",
                    args.type
                );
                return reaction.toObject();
            }),

        unreactToPost: (_parent, args: { postId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.postId, "postId");
                await context.services.reactionService.removeReaction(
                    authUser.id,
                    args.postId,
                    "Post"
                );
                return { success: true, message: "Post reaction removed successfully" };
            }),

        reactToComment: (_parent, args: { commentId: string; type: ReactionType }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.commentId, "commentId");
                const reaction = await context.services.reactionService.addOrUpdateReaction(
                    authUser.id,
                    args.commentId,
                    "Comment",
                    args.type
                );
                return reaction.toObject();
            }),

        unreactToComment: (_parent, args: { commentId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.commentId, "commentId");
                await context.services.reactionService.removeReaction(
                    authUser.id,
                    args.commentId,
                    "Comment"
                );
                return { success: true, message: "Comment reaction removed successfully" };
            })
    },

    Reaction: {
        id: (parent: AnyRecord) => resolveId(parent),
        userId: (parent: AnyRecord) => String(parent.userId),
        refId: (parent: AnyRecord) => String(parent.refId),
        user: async (parent: AnyRecord, _args, context) => {
            if (parent.user) return parent.user;
            const uid = new Types.ObjectId(String(parent.userId));
            const doc = await context.repositories.userRepository.getOne({ _id: uid });
            return doc ? doc.toObject() : null;
        },
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt),
        updatedAt: (parent: AnyRecord) =>
            parent.updatedAt ? toIsoDate(parent.updatedAt) : null
    }
};
