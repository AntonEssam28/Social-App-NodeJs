export const TOKENS = {
    // Services
    authService: Symbol("AuthService"),
    userService: Symbol("UserService"),
    postService: Symbol("PostService"),
    commentService: Symbol("CommentService"),
    notificationService: Symbol("NotificationService"),
    reactionService: Symbol("ReactionService"),
    chatService: Symbol("ChatService"),

    // Controllers
    authController: Symbol("AuthController"),
    userController: Symbol("UserController"),
    postController: Symbol("PostController"),
    commentController: Symbol("CommentController"),
    notificationController: Symbol("NotificationController"),
    reactionController: Symbol("ReactionController"),
    chatController: Symbol("ChatController"),

    // Repositories
    userRepository: Symbol("UserRepository"),
    followRepository: Symbol("FollowRepository"),
    friendRequestRepository: Symbol("FriendRequestRepository"),
    friendRepository: Symbol("FriendRepository"),
    blacklistRepository: Symbol("BlacklistRepository"),
    postRepository: Symbol("PostRepository"),
    commentRepository: Symbol("CommentRepository"),
    notificationRepository: Symbol("NotificationRepository"),
    reactionRepository: Symbol("ReactionRepository"),
    messageRepository: Symbol("MessageRepository"),

    // Providers
    cloudProvider: Symbol("CloudProvider"),
    mailjetProvider: Symbol("MailjetProvider"),
    nodeMailerProvider: Symbol("NodeMailerProvider"),
    firebaseProvider: Symbol("FirebaseProvider"),
    cacheProvider: Symbol("CacheProvider"),

    // Utilities
    generateOTPCode: Symbol("GenerateOTPCode"),
    verifyGoogleToken: Symbol("VerifyGoogleToken"),
} as const;
