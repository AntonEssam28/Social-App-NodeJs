import { GraphQLError } from "graphql";
import { Types } from "mongoose";
import { requireAuth, requireValidObjectId } from "../context";
import {
    AnyRecord,
    canViewerAccessUserContent,
    resolveId,
    ResolverMap,
    runWithErrorMapping,
    toIsoDate
} from "./common.graphql";

export const commentTypeDefs = `#graphql
"""
Post comment or nested reply. Main comments have parentId = null and resolve nested replies.
"""
type Comment {
    id: ID!
    content: String!
    userId: ID!
    postId: ID!
    parentId: ID
    author: User
    reactionsCount: Int!
    replies: [Comment!]!
    reactions: [Reaction!]!
    myReaction: Reaction
    createdAt: String!
    updatedAt: String
}

type DeleteCommentPayload {
    success: Boolean!
    message: String!
    deletedCount: Int!
}

input CreateCommentInput {
    postId: ID!
    content: String!
    parentId: ID
}

input UpdateCommentInput {
    content: String!
}
`;

export const commentQueryFields = `#graphql
    comment(commentId: ID!): Comment!
    postComments(postId: ID!): [Comment!]!
    commentReplies(commentId: ID!): [Comment!]!
`;

export const commentMutationFields = `#graphql
    createComment(input: CreateCommentInput!): Comment!
    updateComment(commentId: ID!, input: UpdateCommentInput!): Comment!
    deleteComment(commentId: ID!): DeleteCommentPayload!
`;

export const commentResolvers: ResolverMap = {
    Query: {
        comment: (_parent, args: { commentId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const viewerId = requireValidObjectId(authUser.id, "User ID");
                requireValidObjectId(args.commentId, "commentId");

                const comment = await context.services.commentService.getComment(args.commentId);
                const post = await context.repositories.postRepository.getOne({
                    _id: comment.postId,
                    isDeleted: false
                });
                if (!post) {
                    throw new GraphQLError("Post not found", {
                        extensions: { code: "NOT_FOUND", statusCode: 404 }
                    });
                }

                const canAccess = await canViewerAccessUserContent(viewerId, post.userId, context);
                if (!canAccess) {
                    throw new GraphQLError("You do not have permission to view this comment", {
                        extensions: { code: "FORBIDDEN", statusCode: 403 }
                    });
                }

                return comment;
            }),

        postComments: (_parent, args: { postId: string }, context) =>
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
                    throw new GraphQLError("You do not have permission to view these comments", {
                        extensions: { code: "FORBIDDEN", statusCode: 403 }
                    });
                }

                return context.services.commentService.getPostComments(args.postId);
            }),

        commentReplies: (_parent, args: { commentId: string }, context) =>
            runWithErrorMapping(async () => {
                requireAuth(context);
                requireValidObjectId(args.commentId, "commentId");
                return context.services.commentService.getCommentReplies(args.commentId);
            })
    },

    Mutation: {
        createComment: (
            _parent,
            args: { input: { postId: string; content: string; parentId?: string | null } },
            context
        ) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.input?.postId, "postId");
                if (args.input?.parentId) {
                    requireValidObjectId(args.input.parentId, "parentId");
                }
                const comment = await context.services.commentService.createComment(
                    authUser.id,
                    args.input.postId,
                    {
                        content: args.input.content,
                        ...(args.input.parentId ? { parentId: args.input.parentId } : {})
                    }
                );
                return comment.toObject();
            }),

        updateComment: (
            _parent,
            args: { commentId: string; input: { content: string } },
            context
        ) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.commentId, "commentId");
                const comment = await context.services.commentService.updateComment(
                    authUser.id,
                    args.commentId,
                    { content: args.input?.content }
                );
                return comment.toObject();
            }),

        deleteComment: (_parent, args: { commentId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.commentId, "commentId");
                const result = await context.services.commentService.deleteComment(
                    authUser.id,
                    args.commentId
                );
                return {
                    success: true,
                    message: "Comment deleted successfully",
                    deletedCount: result.deletedCount
                };
            })
    },

    Comment: {
        id: (parent: AnyRecord) => resolveId(parent),
        userId: (parent: AnyRecord) => String(parent.userId),
        postId: (parent: AnyRecord) => String(parent.postId),
        parentId: (parent: AnyRecord) =>
            parent.parentId ? String(parent.parentId) : null,
        author: async (parent: AnyRecord, _args, context) => {
            if (parent.author) return parent.author;
            const authorId = new Types.ObjectId(String(parent.userId));
            const user = await context.repositories.userRepository.getOne({ _id: authorId });
            return user ? user.toObject() : null;
        },
        replies: async (parent: AnyRecord, _args, context) => {
            if (Array.isArray(parent.replies)) return parent.replies;
            const commentId = new Types.ObjectId(resolveId(parent));
            return context.repositories.commentRepository.findRepliesByParent(commentId);
        },
        reactions: async (parent: AnyRecord, _args, context) => {
            if (Array.isArray(parent.reactions)) return parent.reactions;
            const commentId = new Types.ObjectId(resolveId(parent));
            return context.repositories.reactionRepository.findByTarget(commentId, "Comment");
        },
        myReaction: async (parent: AnyRecord, _args, context) => {
            if (!context.user?.id) return null;
            const viewerId = new Types.ObjectId(context.user.id);
            const commentId = new Types.ObjectId(resolveId(parent));
            const doc = await context.repositories.reactionRepository.find(
                viewerId,
                commentId,
                "Comment"
            );
            return doc ? doc.toObject() : null;
        },
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt),
        updatedAt: (parent: AnyRecord) =>
            parent.updatedAt ? toIsoDate(parent.updatedAt) : null
    }
};
