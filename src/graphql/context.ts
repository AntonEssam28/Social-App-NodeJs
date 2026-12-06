import type { Request, Response } from "express";
import { GraphQLError } from "graphql";
import { Types } from "mongoose";
import container from "../lib/di/container";
import { TOKENS } from "../lib/di/tokens";
import { extractBearerToken, verifyAccessToken } from "../lib/auth/verifyToken";
import { AppError } from "../lib/error/error";
import { TUserPayload } from "../lib/interface/userPayload.interface";
import type { UserRepository } from "../app/user/repository/user.repository";
import type { FollowRepository } from "../app/user/repository/follow.repository";
import type { FriendRequestRepository } from "../app/user/repository/friend-request.repository";
import type { FriendRepository } from "../app/user/repository/friend.repository";
import type { BlacklistRepository } from "../app/user/repository/blacklist.repository";
import type { PostRepository } from "../app/post/repository/post.repository";
import type { CommentRepository } from "../app/comment/repository/comment.repository";
import type { ReactionRepository } from "../app/reaction/repository/reaction.repository";
import type { MessageRepository } from "../app/chat/repository/message.repository";
import type { NotificationRepository } from "../app/notification/repository/notification.repository";
import type { AuthService } from "../app/auth/service/auth.service";
import type { UserService } from "../app/user/service/user.service";
import type { PostService } from "../app/post/service/post.service";
import type { CommentService } from "../app/comment/service/comment.service";
import type { ReactionService } from "../app/reaction/service/reaction.service";
import type { NotificationService } from "../app/notification/service/notification.service";
import type { ChatService } from "../app/chat/service/chat.service";

export interface GraphQLContext extends Record<PropertyKey, unknown> {
    req: Request;
    res?: Response;
    rawAccessToken?: string;
    user: TUserPayload | null;
    authError: string | null;
    repositories: {
        userRepository: UserRepository;
        followRepository: FollowRepository;
        friendRequestRepository: FriendRequestRepository;
        friendRepository: FriendRepository;
        blacklistRepository: BlacklistRepository;
        postRepository: PostRepository;
        commentRepository: CommentRepository;
        reactionRepository: ReactionRepository;
        messageRepository: MessageRepository;
        notificationRepository: NotificationRepository;
    };
    services: {
        authService: AuthService;
        userService: UserService;
        postService: PostService;
        commentService: CommentService;
        reactionService: ReactionService;
        notificationService: NotificationService;
        chatService: ChatService;
    };
}

export function extractCookieValue(cookieHeader: string | undefined, key: string): string | undefined {
    if (!cookieHeader) return undefined;
    const parts = cookieHeader.split(";");
    for (const part of parts) {
        const [rawKey, ...rawVal] = part.trim().split("=");
        if (rawKey === key) {
            const value = rawVal.join("=").trim();
            return value ? decodeURIComponent(value) : undefined;
        }
    }
    return undefined;
}

export async function createGraphQLContext(
    req: Request,
    res?: Response
): Promise<GraphQLContext> {
    const rawHeaderAuth = req?.headers?.authorization;
    const headerToken = extractBearerToken(
        typeof rawHeaderAuth === "string" ? rawHeaderAuth : undefined
    );
    const cookieToken =
        (typeof req?.cookies?.access_token === "string"
            ? req.cookies.access_token
            : undefined) ??
        extractCookieValue(
            typeof req?.headers?.cookie === "string" ? req.headers.cookie : undefined,
            "access_token"
        );

    const rawToken = headerToken ?? cookieToken;

    let user: TUserPayload | null = null;
    let authError: string | null = null;

    if (rawToken) {
        try {
            user = await verifyAccessToken(rawToken);
        } catch (error) {
            authError =
                error instanceof Error ? error.message : "Invalid or expired access token";
        }
    }

    return {
        req,
        res,
        rawAccessToken: rawToken,
        user,
        authError,
        repositories: {
            userRepository: container.resolve<UserRepository>(TOKENS.userRepository),
            followRepository: container.resolve<FollowRepository>(TOKENS.followRepository),
            friendRequestRepository: container.resolve<FriendRequestRepository>(
                TOKENS.friendRequestRepository
            ),
            friendRepository: container.resolve<FriendRepository>(TOKENS.friendRepository),
            blacklistRepository: container.resolve<BlacklistRepository>(TOKENS.blacklistRepository),
            postRepository: container.resolve<PostRepository>(TOKENS.postRepository),
            commentRepository: container.resolve<CommentRepository>(TOKENS.commentRepository),
            reactionRepository: container.resolve<ReactionRepository>(TOKENS.reactionRepository),
            messageRepository: container.resolve<MessageRepository>(TOKENS.messageRepository),
            notificationRepository: container.resolve<NotificationRepository>(
                TOKENS.notificationRepository
            )
        },
        services: {
            authService: container.resolve<AuthService>(TOKENS.authService),
            userService: container.resolve<UserService>(TOKENS.userService),
            postService: container.resolve<PostService>(TOKENS.postService),
            commentService: container.resolve<CommentService>(TOKENS.commentService),
            reactionService: container.resolve<ReactionService>(TOKENS.reactionService),
            notificationService: container.resolve<NotificationService>(TOKENS.notificationService),
            chatService: container.resolve<ChatService>(TOKENS.chatService)
        }
    };
}

export function requireAuth(context: GraphQLContext): TUserPayload {
    if (!context.user) {
        throw new GraphQLError(context.authError ?? "Authentication required", {
            extensions: {
                code: "UNAUTHENTICATED",
                statusCode: 401
            }
        });
    }
    return context.user;
}

export function requireValidObjectId(value: unknown, label = "ID"): Types.ObjectId {
    if (typeof value !== "string" || !Types.ObjectId.isValid(value)) {
        throw new GraphQLError(`Invalid ${label}`, {
            extensions: {
                code: "BAD_USER_INPUT",
                statusCode: 400
            }
        });
    }
    return new Types.ObjectId(value);
}

export function toGraphQLError(error: unknown): GraphQLError {
    if (error instanceof GraphQLError) return error;
    if (error instanceof AppError) {
        const codeByStatus: Record<number, string> = {
            400: "BAD_USER_INPUT",
            401: "UNAUTHENTICATED",
            403: "FORBIDDEN",
            404: "NOT_FOUND",
            409: "CONFLICT"
        };
        return new GraphQLError(error.message, {
            extensions: {
                code: codeByStatus[error.statusCode] ?? "INTERNAL_SERVER_ERROR",
                statusCode: error.statusCode
            }
        });
    }
    if (error instanceof Error) {
        return new GraphQLError(error.message, {
            extensions: { code: "INTERNAL_SERVER_ERROR", statusCode: 500 }
        });
    }
    return new GraphQLError("Internal server error", {
        extensions: { code: "INTERNAL_SERVER_ERROR", statusCode: 500 }
    });
}
