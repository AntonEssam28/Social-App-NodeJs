export const TOKENS = {
    // Services
    authService: Symbol("AuthService"),
    userService: Symbol("UserService"),
    postService: Symbol("PostService"),
    commentService: Symbol("CommentService"),

    // Controllers
    authController: Symbol("AuthController"),
    userController: Symbol("UserController"),
    postController: Symbol("PostController"),
    commentController: Symbol("CommentController"),

    // Repositories
    userRepository: Symbol("UserRepository"),
    followRepository: Symbol("FollowRepository"),
    postRepository: Symbol("PostRepository"),
    commentRepository: Symbol("CommentRepository"),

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
