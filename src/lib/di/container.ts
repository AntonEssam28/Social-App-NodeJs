import "reflect-metadata";
import { container } from "tsyringe";
import { TOKENS } from "./tokens";

import { AuthService } from "../../app/auth/service/auth.service";
import { UserService } from "../../app/user/service/user.service";
import { PostService } from "../../app/post/service/post.service";
import { CommentService } from "../../app/comment/service/comment.service";
import { NotificationService } from "../../app/notification/service/notification.service";
import { ReactionService } from "../../app/reaction/service/reaction.service";
import { ChatService } from "../../app/chat/service/chat.service";

import { AuthController } from "../../app/auth/controller/auth.controller";
import { UserController } from "../../app/user/controller/user.controller";
import { PostController } from "../../app/post/controller/post.controller";
import { CommentController } from "../../app/comment/controller/comment.controller";
import { NotificationController } from "../../app/notification/controller/notification.controller";
import { ReactionController } from "../../app/reaction/controller/reaction.controller";
import { ChatController } from "../../app/chat/controller/chat.controller";

import { UserRepository } from "../../app/user/repository/user.repository";
import { FollowRepository } from "../../app/user/repository/follow.repository";
import { FriendRequestRepository } from "../../app/user/repository/friend-request.repository";
import { FriendRepository } from "../../app/user/repository/friend.repository";
import { BlacklistRepository } from "../../app/user/repository/blacklist.repository";
import { PostRepository } from "../../app/post/repository/post.repository";
import { CommentRepository } from "../../app/comment/repository/comment.repository";
import { NotificationRepository } from "../../app/notification/repository/notification.repository";
import { ReactionRepository } from "../../app/reaction/repository/reaction.repository";
import { MessageRepository } from "../../app/chat/repository/message.repository";

import { s3CloudProvider } from "../cloud/init";
import { cacheProvider } from "../cache/init";
import { mailjetProvider, nodeMailerProvider, fireBaseProvider } from "../notification/init";
import { generateOTPCode } from "../utils/otp";
import { verifyGoogleToken } from "../utils/google-auth";

// Services
container.registerSingleton(TOKENS.authService, AuthService);
container.registerSingleton(TOKENS.userService, UserService);
container.registerSingleton(TOKENS.postService, PostService);
container.registerSingleton(TOKENS.commentService, CommentService);
container.registerSingleton(TOKENS.notificationService, NotificationService);
container.registerSingleton(TOKENS.reactionService, ReactionService);
container.registerSingleton(TOKENS.chatService, ChatService);

// Controllers
container.registerSingleton(TOKENS.authController, AuthController);
container.registerSingleton(TOKENS.userController, UserController);
container.registerSingleton(TOKENS.postController, PostController);
container.registerSingleton(TOKENS.commentController, CommentController);
container.registerSingleton(TOKENS.notificationController, NotificationController);
container.registerSingleton(TOKENS.reactionController, ReactionController);
container.registerSingleton(TOKENS.chatController, ChatController);

// Repositories
container.registerSingleton(TOKENS.userRepository, UserRepository);
container.registerSingleton(TOKENS.followRepository, FollowRepository);
container.registerSingleton(TOKENS.friendRequestRepository, FriendRequestRepository);
container.registerSingleton(TOKENS.friendRepository, FriendRepository);
container.registerSingleton(TOKENS.blacklistRepository, BlacklistRepository);
container.registerSingleton(TOKENS.postRepository, PostRepository);
container.registerSingleton(TOKENS.commentRepository, CommentRepository);
container.registerSingleton(TOKENS.notificationRepository, NotificationRepository);
container.registerSingleton(TOKENS.reactionRepository, ReactionRepository);
container.registerSingleton(TOKENS.messageRepository, MessageRepository);

// Providers
container.registerInstance(TOKENS.cloudProvider, s3CloudProvider);
container.registerInstance(TOKENS.mailjetProvider, mailjetProvider);
container.registerInstance(TOKENS.nodeMailerProvider, nodeMailerProvider);
container.registerInstance(TOKENS.firebaseProvider, fireBaseProvider);
container.registerInstance(TOKENS.cacheProvider, cacheProvider);

// Utilities
container.registerInstance(TOKENS.generateOTPCode, generateOTPCode);
container.registerInstance(TOKENS.verifyGoogleToken, verifyGoogleToken);

export default container;