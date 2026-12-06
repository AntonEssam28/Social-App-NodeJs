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

export const postTypeDefs = `#graphql
"""
Social post authored by a user, resolving nested author, comments, and reactions.
"""
type Post {
    id: ID!
    content: String!
    userId: ID!
    author: User
    commentsCount: Int!
    reactionsCount: Int!
    allowsComments: Boolean!
    comments: [Comment!]!
    reactions: [Reaction!]!
    myReaction: Reaction
    createdAt: String!
    updatedAt: String
}

input CreatePostInput {
    content: String!
    allowsComments: Boolean
}

input UpdatePostInput {
    content: String
    allowsComments: Boolean
}
`;

export const postQueryFields = `#graphql
    myPosts: [Post!]!
    feed(limit: Int = 20, offset: Int = 0): [Post!]!
    post(postId: ID!): Post!
    userPosts(userId: ID!): [Post!]!
`;

export const postMutationFields = `#graphql
    createPost(input: CreatePostInput!): Post!
    updatePost(postId: ID!, input: UpdatePostInput!): Post!
    deletePost(postId: ID!): ActionResult!
`;

export const postResolvers: ResolverMap = {
    Query: {
        myPosts: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const posts = await context.services.postService.getMyPosts(authUser.id);
                return posts.map((post) => post.toObject());
            }),

        feed: (_parent, args: { limit?: number; offset?: number }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const viewerId = requireValidObjectId(authUser.id, "User ID");

                const [friendEntries, followingIds, blockedIds] = await Promise.all([
                    context.repositories.friendRepository.getFriends(viewerId),
                    context.repositories.followRepository.getFollowingIds(viewerId),
                    context.repositories.blacklistRepository.getBlockedRelationUserIds(viewerId)
                ]);

                const blockedSet = new Set(blockedIds.map((id) => id.toString()));
                const candidateMap = new Map<string, Types.ObjectId>();
                candidateMap.set(viewerId.toString(), viewerId);

                for (const entry of friendEntries) {
                    const key = entry.friendId.toString();
                    if (!blockedSet.has(key)) candidateMap.set(key, entry.friendId);
                }
                for (const id of followingIds) {
                    const key = id.toString();
                    if (!blockedSet.has(key)) candidateMap.set(key, id);
                }

                const posts = await context.repositories.postRepository.findFeedPosts(
                    Array.from(candidateMap.values()),
                    args.limit ?? 20,
                    args.offset ?? 0
                );
                return posts.map((post) => post.toObject());
            }),

        post: (_parent, args: { postId: string }, context) =>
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
                    throw new GraphQLError("You do not have permission to view this post", {
                        extensions: { code: "FORBIDDEN", statusCode: 403 }
                    });
                }

                return post.toObject();
            }),

        userPosts: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const viewerId = requireValidObjectId(authUser.id, "User ID");
                const targetId = requireValidObjectId(args.userId, "userId");

                const targetUser = await context.repositories.userRepository.getOne({
                    _id: targetId
                });
                if (!targetUser) {
                    throw new GraphQLError("User not found", {
                        extensions: { code: "NOT_FOUND", statusCode: 404 }
                    });
                }

                const canAccess = await canViewerAccessUserContent(viewerId, targetId, context);
                if (!canAccess) {
                    throw new GraphQLError("This user's posts are private or unavailable", {
                        extensions: { code: "FORBIDDEN", statusCode: 403 }
                    });
                }

                const posts = await context.repositories.postRepository.findByUser(targetId);
                return posts.map((post) => post.toObject());
            })
    },

    Mutation: {
        createPost: (_parent, args: { input: Record<string, unknown> }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const post = await context.services.postService.createPost(
                    authUser.id,
                    args.input ?? {}
                );
                return post.toObject();
            }),

        updatePost: (
            _parent,
            args: { postId: string; input: Record<string, unknown> },
            context
        ) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.postId, "postId");
                const post = await context.services.postService.updatePost(
                    authUser.id,
                    args.postId,
                    args.input ?? {}
                );
                return post.toObject();
            }),

        deletePost: (_parent, args: { postId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.postId, "postId");
                await context.services.postService.deletePost(authUser.id, args.postId);
                return { success: true, message: "Post deleted successfully" };
            })
    },

    Post: {
        id: (parent: AnyRecord) => resolveId(parent),
        userId: (parent: AnyRecord) => String(parent.userId),
        author: async (parent: AnyRecord, _args, context) => {
            if (parent.author) return parent.author;
            const authorId = new Types.ObjectId(String(parent.userId));
            const user = await context.repositories.userRepository.getOne({ _id: authorId });
            return user ? user.toObject() : null;
        },
        comments: async (parent: AnyRecord, _args, context) => {
            if (Array.isArray(parent.comments)) return parent.comments;
            const postId = new Types.ObjectId(resolveId(parent));
            const [mainComments, allReplies] = await Promise.all([
                context.repositories.commentRepository.findMainByPost(postId),
                context.repositories.commentRepository.findRepliesByPost(postId)
            ]);
            const repliesByParent = new Map<string, AnyRecord[]>();
            for (const reply of allReplies) {
                if (!reply.parentId) continue;
                const key = reply.parentId.toString();
                const list = repliesByParent.get(key) ?? [];
                list.push(reply);
                repliesByParent.set(key, list);
            }
            const attach = (node: AnyRecord): AnyRecord => ({
                ...node,
                replies: (repliesByParent.get(String(node._id)) ?? []).map(attach)
            });
            return mainComments.map(attach);
        },
        reactions: async (parent: AnyRecord, _args, context) => {
            if (Array.isArray(parent.reactions)) return parent.reactions;
            const postId = new Types.ObjectId(resolveId(parent));
            return context.repositories.reactionRepository.findByTarget(postId, "Post");
        },
        myReaction: async (parent: AnyRecord, _args, context) => {
            if (!context.user?.id) return null;
            const viewerId = new Types.ObjectId(context.user.id);
            const postId = new Types.ObjectId(resolveId(parent));
            const doc = await context.repositories.reactionRepository.find(
                viewerId,
                postId,
                "Post"
            );
            return doc ? doc.toObject() : null;
        },
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt),
        updatedAt: (parent: AnyRecord) =>
            parent.updatedAt ? toIsoDate(parent.updatedAt) : null
    }
};
