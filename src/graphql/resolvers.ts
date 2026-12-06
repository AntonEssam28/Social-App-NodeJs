import { GraphQLError } from "graphql";
import { Types } from "mongoose";
import {
    GraphQLContext,
    requireAuth,
    requireValidObjectId,
    toGraphQLError
} from "./context";
import { emitNewMessageToUsers } from "../lib/socket/socket";

type AnyRecord = Record<string, any>;

function resolveId(source: AnyRecord): string {
    const raw = source._id ?? source.id;
    return raw ? String(raw) : "";
}

function toIsoDate(value: unknown): string {
    if (value instanceof Date) return value.toISOString();
    if (typeof value === "string") return value;
    return new Date().toISOString();
}

async function canViewerAccessUserContent(
    viewerId: Types.ObjectId,
    targetId: Types.ObjectId,
    ctx: GraphQLContext
): Promise<boolean> {
    if (viewerId.equals(targetId)) return true;

    if (await ctx.repositories.blacklistRepository.isBlockedBetween(viewerId, targetId)) {
        return false;
    }

    const target = await ctx.repositories.userRepository.getOne({ _id: targetId });
    if (!target) return false;
    if (!target.isPrivate) return true;

    const [areFriends, followRelation] = await Promise.all([
        ctx.repositories.friendRepository.areFriends(viewerId, targetId),
        ctx.repositories.followRepository.find(viewerId, targetId)
    ]);

    return Boolean(areFriends) || followRelation?.status === "accepted";
}

async function runWithErrorMapping<T>(fn: () => Promise<T>): Promise<T> {
    try {
        return await fn();
    } catch (error) {
        throw toGraphQLError(error);
    }
}

export const resolvers: Record<
    string,
    Record<string, (parent: any, args: any, context: GraphQLContext) => any>
> = {
    Query: {
        me: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const userId = requireValidObjectId(authUser.id, "User ID");
                const user = await context.repositories.userRepository.getOne({ _id: userId });
                if (!user) {
                    throw new GraphQLError("User not found", {
                        extensions: { code: "NOT_FOUND", statusCode: 404 }
                    });
                }
                return user.toObject();
            }),

        userProfile: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const viewerId = requireValidObjectId(authUser.id, "User ID");
                const targetId = requireValidObjectId(args.userId, "target userId");

                if (
                    !viewerId.equals(targetId) &&
                    (await context.repositories.blacklistRepository.isBlockedBetween(
                        viewerId,
                        targetId
                    ))
                ) {
                    throw new GraphQLError(
                        "Action is not allowed because one of the users has blocked the other.",
                        { extensions: { code: "FORBIDDEN", statusCode: 403 } }
                    );
                }

                const user = await context.repositories.userRepository.getOne({ _id: targetId });
                if (!user) {
                    throw new GraphQLError("User not found", {
                        extensions: { code: "NOT_FOUND", statusCode: 404 }
                    });
                }
                return user.toObject();
            }),

        searchUsers: (_parent, args: { query: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                if (typeof args.query !== "string") {
                    throw new GraphQLError("Search query is required", {
                        extensions: { code: "BAD_USER_INPUT", statusCode: 400 }
                    });
                }
                return context.services.userService.searchUsers(authUser.id, args.query);
            }),

        friends: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const userId = requireValidObjectId(authUser.id, "User ID");
                const friendEntries = await context.repositories.friendRepository.getFriends(userId);
                if (friendEntries.length === 0) return [];

                const friendIds = friendEntries.map((entry) => entry.friendId);
                return context.repositories.userRepository.findBasicProfiles(friendIds);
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
            }),

        messageHistory: (
            _parent,
            args: { withUserId: string; limit?: number; offset?: number },
            context
        ) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.withUserId, "withUserId");
                return context.services.chatService.getMessageHistory(
                    authUser.id,
                    args.withUserId,
                    args.limit ?? 50,
                    args.offset ?? 0
                );
            }),

        notifications: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.notificationService.getMyNotifications(authUser.id);
            })
    },

    Mutation: {
        updateProfile: (_parent, args: { input: Record<string, unknown> }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.updateProfile(authUser.id, args.input ?? {});
            }),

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
            }),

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
                await context.services.commentService.deleteComment(authUser.id, args.commentId);
                return { success: true, message: "Comment deleted successfully" };
            }),

        sendMessage: (
            _parent,
            args: { input: { receiverId: string; content: string } },
            context
        ) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.input?.receiverId, "receiverId");
                const saved = await context.services.chatService.sendMessage(
                    authUser.id,
                    args.input.receiverId,
                    args.input.content
                );
                const plain = saved.toObject();
                emitNewMessageToUsers({
                    id: saved._id.toString(),
                    _id: saved._id.toString(),
                    senderId: saved.senderId.toString(),
                    receiverId: saved.receiverId.toString(),
                    content: saved.content,
                    isSeen: saved.isSeen,
                    createdAt: (saved.createdAt ?? new Date()).toISOString()
                });
                return plain;
            }),

        markConversationSeen: (_parent, args: { withUserId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.withUserId, "withUserId");
                return context.services.chatService.markConversationSeen(
                    authUser.id,
                    args.withUserId
                );
            }),

        markNotificationSeen: (_parent, args: { notificationId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.notificationId, "notificationId");
                const updated = await context.services.notificationService.markAsSeen(
                    authUser.id,
                    args.notificationId
                );
                return updated.toObject();
            }),

        markAllNotificationsSeen: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const result = await context.services.notificationService.markAllAsSeen(
                    authUser.id
                );
                return result.modifiedCount;
            }),

        deleteNotification: (_parent, args: { notificationId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.notificationId, "notificationId");
                await context.services.notificationService.deleteNotification(
                    authUser.id,
                    args.notificationId
                );
                return { success: true, message: "Notification deleted successfully" };
            })
    },

    User: {
        id: (parent: AnyRecord) => resolveId(parent),
        email: (parent: AnyRecord, _args, context) => {
            const viewerId = context.user?.id;
            return viewerId && viewerId === resolveId(parent) ? parent.email ?? null : null;
        },
        phoneNumber: (parent: AnyRecord, _args, context) => {
            const viewerId = context.user?.id;
            return viewerId && viewerId === resolveId(parent) ? parent.phoneNumber ?? null : null;
        },
        isPrivate: (parent: AnyRecord) => parent.isPrivate === true,
        followersCount: async (parent: AnyRecord, _args, context) => {
            if (typeof parent.followersCount === "number") return parent.followersCount;
            const userId = new Types.ObjectId(resolveId(parent));
            return context.repositories.followRepository.countFollowers(userId);
        },
        followingCount: async (parent: AnyRecord, _args, context) => {
            if (typeof parent.followingCount === "number") return parent.followingCount;
            const userId = new Types.ObjectId(resolveId(parent));
            return context.repositories.followRepository.countFollowing(userId);
        },
        friendsCount: async (parent: AnyRecord, _args, context) => {
            if (typeof parent.friendsCount === "number") return parent.friendsCount;
            const userId = new Types.ObjectId(resolveId(parent));
            return context.repositories.friendRepository.countFriends(userId);
        },
        posts: async (parent: AnyRecord, _args, context) => {
            const targetId = new Types.ObjectId(resolveId(parent));
            const viewerId = context.user?.id ? new Types.ObjectId(context.user.id) : null;
            if (!viewerId) return [];
            const canAccess = await canViewerAccessUserContent(viewerId, targetId, context);
            if (!canAccess) return [];
            const posts = await context.repositories.postRepository.findByUser(targetId);
            return posts.map((post) => post.toObject());
        }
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
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt),
        updatedAt: (parent: AnyRecord) =>
            parent.updatedAt ? toIsoDate(parent.updatedAt) : null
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
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt),
        updatedAt: (parent: AnyRecord) =>
            parent.updatedAt ? toIsoDate(parent.updatedAt) : null
    },

    Message: {
        id: (parent: AnyRecord) => resolveId(parent),
        senderId: (parent: AnyRecord) => String(parent.senderId),
        receiverId: (parent: AnyRecord) => String(parent.receiverId),
        sender: async (parent: AnyRecord, _args, context) => {
            if (parent.sender) return parent.sender;
            const senderId = new Types.ObjectId(String(parent.senderId));
            const user = await context.repositories.userRepository.getOne({ _id: senderId });
            return user ? user.toObject() : null;
        },
        receiver: async (parent: AnyRecord, _args, context) => {
            if (parent.receiver) return parent.receiver;
            const receiverId = new Types.ObjectId(String(parent.receiverId));
            const user = await context.repositories.userRepository.getOne({ _id: receiverId });
            return user ? user.toObject() : null;
        },
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt)
    },

    Notification: {
        id: (parent: AnyRecord) => resolveId(parent),
        notificationId: (parent: AnyRecord) =>
            String(parent.notification_id ?? resolveId(parent)),
        recipientId: (parent: AnyRecord) => String(parent.recipient_id),
        senderId: (parent: AnyRecord) => String(parent.sender_id),
        sender: async (parent: AnyRecord, _args, context) => {
            if (parent.sender) return parent.sender;
            const senderId = new Types.ObjectId(String(parent.sender_id));
            const user = await context.repositories.userRepository.getOne({ _id: senderId });
            return user ? user.toObject() : null;
        },
        targetId: (parent: AnyRecord) => String(parent.target_id),
        isSeen: (parent: AnyRecord) => Boolean(parent.is_seen ?? parent.is_read),
        createdAt: (parent: AnyRecord) => toIsoDate(parent.created_at ?? parent.createdAt)
    }
};
