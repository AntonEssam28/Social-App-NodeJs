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

export const userTypeDefs = `#graphql
"""
Authenticated or public user profile representation.
Sensitive fields (email, phoneNumber, 2FA state) are only visible to the account owner.
"""
type User {
    id: ID!
    userName: String!
    email: String
    gender: Int
    phoneNumber: String
    profilePicturePath: String
    isPrivate: Boolean!
    isVerified: Boolean
    isTwoStepVerificationEnabled: Boolean
    followersCount: Int!
    followingCount: Int!
    friendsCount: Int!
    posts: [Post!]!
    friends: [User!]!
}

type UserProfile {
    id: ID!
    userName: String!
    profilePicturePath: String
    gender: Int
    isPrivate: Boolean!
    followersCount: Int!
    followingCount: Int!
    friendsCount: Int!
    followStatus: String!
    restricted: Boolean!
    user: User
}

type PrivacyPayload {
    isPrivate: Boolean!
}

type PresignedUrlPayload {
    uploadUrl: String!
}

type FollowStatusPayload {
    status: String!
}

type FollowRequest {
    user: User
    createdAt: String!
}

type FriendRequest {
    senderId: ID!
    receiverId: ID!
    sender: User
    receiver: User
    createdAt: String!
}

type FriendApprovalPayload {
    status: String!
    userId: ID!
    friendId: ID!
}

type FriendDeclinePayload {
    status: String!
    blockedUser: ID!
}

type FriendEntry {
    userId: ID!
    friendId: ID!
    friend: User
    createdAt: String!
}

type BlockPayload {
    blocked: Boolean!
    blockedUser: ID!
}

type BlacklistEntry {
    userId: ID!
    blockedUser: ID!
    user: User
    createdAt: String!
}

input UpdateProfileInput {
    userName: String
    phoneNumber: String
    gender: Int
}
`;

export const userQueryFields = `#graphql
    me: User!
    userProfile(userId: ID!): UserProfile!
    searchUsers(query: String!): [User!]!
    suggestions: [User!]!
    followRequests: [FollowRequest!]!
    friendRequests: [FriendRequest!]!
    sentFriendRequests: [FriendRequest!]!
    friends: [FriendEntry!]!
    blacklist: [BlacklistEntry!]!
`;

export const userMutationFields = `#graphql
    updateProfile(input: UpdateProfileInput!): User!
    setProfilePrivacy(isPrivate: Boolean!): PrivacyPayload!
    generateProfilePictureUploadUrl(fileName: String!, contentType: String!): PresignedUrlPayload!
    deleteProfilePicture: User!
    followUser(userId: ID!): FollowStatusPayload!
    unfollowUser(userId: ID!): ActionResult!
    acceptFollowRequest(userId: ID!): FollowStatusPayload!
    declineFollowRequest(userId: ID!): FollowStatusPayload!
    sendFriendRequest(userId: ID!): FriendRequest!
    acceptFriendRequest(userId: ID!): FriendApprovalPayload!
    declineFriendRequest(userId: ID!): FriendDeclinePayload!
    unfriendUser(userId: ID!): ActionResult!
    blockUser(userId: ID!): BlockPayload!
    unblockUser(userId: ID!): ActionResult!
`;

export const userResolvers: ResolverMap = {
    Query: {
        me: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.getMyProfile(authUser.id);
            }),

        userProfile: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                return context.services.userService.getProfile(args.userId, authUser.id);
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

        suggestions: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.getSuggestions(authUser.id);
            }),

        followRequests: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.getFollowRequests(authUser.id);
            }),

        friendRequests: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.getFriendRequests(authUser.id);
            }),

        sentFriendRequests: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.getSentFriendRequests(authUser.id);
            }),

        friends: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.getFriends(authUser.id);
            }),

        blacklist: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.getBlockedUsers(authUser.id);
            })
    },

    Mutation: {
        updateProfile: (_parent, args: { input: Record<string, unknown> }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.updateProfile(authUser.id, args.input ?? {});
            }),

        setProfilePrivacy: (_parent, args: { isPrivate: boolean }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.userService.setProfilePrivacy(authUser.id, args.isPrivate);
            }),

        generateProfilePictureUploadUrl: (
            _parent,
            args: { fileName: string; contentType: string },
            context
        ) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                if (typeof args.fileName !== "string" || !args.fileName.trim()) {
                    throw new GraphQLError("fileName is required", {
                        extensions: { code: "BAD_USER_INPUT", statusCode: 400 }
                    });
                }
                if (typeof args.contentType !== "string" || !args.contentType.startsWith("image/")) {
                    throw new GraphQLError("contentType must be an image MIME type", {
                        extensions: { code: "BAD_USER_INPUT", statusCode: 400 }
                    });
                }
                const uploadUrl = await context.services.userService.generatePresignedUrl(
                    {
                        originalname: args.fileName.trim(),
                        mimetype: args.contentType
                    },
                    authUser.id
                );
                return { uploadUrl };
            }),

        deleteProfilePicture: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const user = await context.services.userService.deleteProfilePicture(authUser.id);
                return user.toObject();
            }),

        followUser: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                return context.services.userService.followUser(authUser.id, args.userId);
            }),

        unfollowUser: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                await context.services.userService.unfollowUser(authUser.id, args.userId);
                return { success: true, message: "User unfollowed successfully" };
            }),

        acceptFollowRequest: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                return context.services.userService.respondToFollowRequest(
                    authUser.id,
                    args.userId,
                    true
                );
            }),

        declineFollowRequest: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                return context.services.userService.respondToFollowRequest(
                    authUser.id,
                    args.userId,
                    false
                );
            }),

        sendFriendRequest: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                return context.services.userService.sendFriendRequest(authUser.id, args.userId);
            }),

        acceptFriendRequest: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                return context.services.userService.acceptFriendRequest(authUser.id, args.userId);
            }),

        declineFriendRequest: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                return context.services.userService.declineFriendRequest(authUser.id, args.userId);
            }),

        unfriendUser: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                await context.services.userService.unfriendUser(authUser.id, args.userId);
                return { success: true, message: "User unfriended successfully" };
            }),

        blockUser: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                return context.services.userService.blockUser(authUser.id, args.userId);
            }),

        unblockUser: (_parent, args: { userId: string }, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                requireValidObjectId(args.userId, "userId");
                await context.services.userService.unblockUser(authUser.id, args.userId);
                return { success: true, message: "User removed from blacklist" };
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
        isVerified: (parent: AnyRecord, _args, context) => {
            const viewerId = context.user?.id;
            return viewerId && viewerId === resolveId(parent) ? Boolean(parent.isVerified) : null;
        },
        isTwoStepVerificationEnabled: (parent: AnyRecord, _args, context) => {
            const viewerId = context.user?.id;
            return viewerId && viewerId === resolveId(parent)
                ? Boolean(parent.isTwoStepVerificationEnabled)
                : null;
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
        },
        friends: async (parent: AnyRecord, _args, context) => {
            const targetId = new Types.ObjectId(resolveId(parent));
            const viewerId = context.user?.id ? new Types.ObjectId(context.user.id) : null;
            if (!viewerId) return [];
            const canAccess = await canViewerAccessUserContent(viewerId, targetId, context);
            if (!canAccess) return [];
            const entries = await context.repositories.friendRepository.getFriends(targetId);
            if (entries.length === 0) return [];
            return context.repositories.userRepository.findBasicProfiles(
                entries.map((entry) => entry.friendId)
            );
        }
    },

    UserProfile: {
        user: async (parent: AnyRecord, _args, context) => {
            const targetId = new Types.ObjectId(String(parent.id));
            const doc = await context.repositories.userRepository.getOne({ _id: targetId });
            return doc ? doc.toObject() : null;
        }
    },

    FollowRequest: {
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt)
    },

    FriendRequest: {
        senderId: (parent: AnyRecord) => String(parent.senderId),
        receiverId: (parent: AnyRecord) => String(parent.receiverId),
        sender: async (parent: AnyRecord, _args, context) => {
            if (parent.sender) return parent.sender;
            const senderId = new Types.ObjectId(String(parent.senderId));
            const doc = await context.repositories.userRepository.getOne({ _id: senderId });
            return doc ? doc.toObject() : null;
        },
        receiver: async (parent: AnyRecord, _args, context) => {
            if (parent.receiver) return parent.receiver;
            const receiverId = new Types.ObjectId(String(parent.receiverId));
            const doc = await context.repositories.userRepository.getOne({ _id: receiverId });
            return doc ? doc.toObject() : null;
        },
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt)
    },

    FriendEntry: {
        userId: (parent: AnyRecord) => String(parent.userId),
        friendId: (parent: AnyRecord) => String(parent.friendId),
        friend: async (parent: AnyRecord, _args, context) => {
            if (parent.friend) return parent.friend;
            const friendId = new Types.ObjectId(String(parent.friendId));
            const doc = await context.repositories.userRepository.getOne({ _id: friendId });
            return doc ? doc.toObject() : null;
        },
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt)
    },

    BlacklistEntry: {
        userId: (parent: AnyRecord) => String(parent.userId),
        blockedUser: (parent: AnyRecord) => String(parent.blockedUser),
        user: async (parent: AnyRecord, _args, context) => {
            if (parent.user) return parent.user;
            const blockedId = new Types.ObjectId(String(parent.blockedUser));
            const doc = await context.repositories.userRepository.getOne({ _id: blockedId });
            return doc ? doc.toObject() : null;
        },
        createdAt: (parent: AnyRecord) => toIsoDate(parent.createdAt)
    }
};
