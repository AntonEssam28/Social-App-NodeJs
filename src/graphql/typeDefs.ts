export const typeDefs = `#graphql
"""
Authenticated or public user profile representation.
Private fields such as email are only exposed to the profile owner.
"""
type User {
    id: ID!
    userName: String!
    email: String
    gender: Int
    phoneNumber: String
    profilePicturePath: String
    isPrivate: Boolean!
    followersCount: Int!
    followingCount: Int!
    friendsCount: Int!
    posts: [Post!]!
}

"""
Social post authored by a user, resolving nested author and main comments.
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
    createdAt: String!
    updatedAt: String
}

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
    createdAt: String!
    updatedAt: String
}

"""
Direct private chat message persisted in MongoDB.
"""
type Message {
    id: ID!
    senderId: ID!
    receiverId: ID!
    sender: User
    receiver: User
    content: String!
    isSeen: Boolean!
    createdAt: String!
}

"""
User notification with seen status and sender resolution.
"""
type Notification {
    id: ID!
    notificationId: ID!
    recipientId: ID!
    senderId: ID!
    sender: User
    type: String!
    targetId: ID!
    isSeen: Boolean!
    createdAt: String!
}

type NotificationsPayload {
    notifications: [Notification!]!
    unseenCount: Int!
}

type ActionResult {
    success: Boolean!
    message: String!
}

input UpdateProfileInput {
    userName: String
    phoneNumber: String
    gender: Int
}

input CreatePostInput {
    content: String!
    allowsComments: Boolean
}

input UpdatePostInput {
    content: String
    allowsComments: Boolean
}

input CreateCommentInput {
    postId: ID!
    content: String!
    parentId: ID
}

input UpdateCommentInput {
    content: String!
}

input SendMessageInput {
    receiverId: ID!
    content: String!
}

"""
All queries require a valid JWT access token (UNAUTHENTICATED error otherwise).
Invalid ObjectIds or arguments return BAD_USER_INPUT; blocked/private resources return FORBIDDEN or NOT_FOUND.
"""
type Query {
    me: User!
    userProfile(userId: ID!): User!
    searchUsers(query: String!): [User!]!
    friends: [User!]!
    feed(limit: Int = 20, offset: Int = 0): [Post!]!
    post(postId: ID!): Post!
    userPosts(userId: ID!): [Post!]!
    postComments(postId: ID!): [Comment!]!
    commentReplies(commentId: ID!): [Comment!]!
    messageHistory(withUserId: ID!, limit: Int = 50, offset: Int = 0): [Message!]!
    notifications: NotificationsPayload!
}

"""
All mutations require a valid JWT access token (UNAUTHENTICATED error otherwise).
Ownership and privacy rules are enforced before mutating data.
"""
type Mutation {
    updateProfile(input: UpdateProfileInput!): User!
    createPost(input: CreatePostInput!): Post!
    updatePost(postId: ID!, input: UpdatePostInput!): Post!
    deletePost(postId: ID!): ActionResult!
    createComment(input: CreateCommentInput!): Comment!
    updateComment(commentId: ID!, input: UpdateCommentInput!): Comment!
    deleteComment(commentId: ID!): ActionResult!
    sendMessage(input: SendMessageInput!): Message!
    markConversationSeen(withUserId: ID!): Int!
    markNotificationSeen(notificationId: ID!): Notification!
    markAllNotificationsSeen: Int!
    deleteNotification(notificationId: ID!): ActionResult!
}
`;
