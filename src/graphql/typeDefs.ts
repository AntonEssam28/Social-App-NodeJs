import { commonTypeDefs } from "./modules/common.graphql";
import { authMutationFields, authTypeDefs } from "./modules/auth.graphql";
import { userMutationFields, userQueryFields, userTypeDefs } from "./modules/user.graphql";
import { postMutationFields, postQueryFields, postTypeDefs } from "./modules/post.graphql";
import {
    commentMutationFields,
    commentQueryFields,
    commentTypeDefs
} from "./modules/comment.graphql";
import {
    reactionMutationFields,
    reactionQueryFields,
    reactionTypeDefs
} from "./modules/reaction.graphql";
import {
    notificationMutationFields,
    notificationQueryFields,
    notificationTypeDefs
} from "./modules/notification.graphql";
import { chatMutationFields, chatQueryFields, chatTypeDefs } from "./modules/chat.graphql";

export const typeDefs = `#graphql
${commonTypeDefs}
${authTypeDefs}
${userTypeDefs}
${postTypeDefs}
${commentTypeDefs}
${reactionTypeDefs}
${notificationTypeDefs}
${chatTypeDefs}

"""
Root GraphQL Query covering Users, Follow, Friends, Blacklist, Posts/Feed, Comments/Replies, Reactions, Notifications, and Chat.
All queries require a valid JWT access token (UNAUTHENTICATED error otherwise).
"""
type Query {
${userQueryFields}
${postQueryFields}
${commentQueryFields}
${reactionQueryFields}
${notificationQueryFields}
${chatQueryFields}
}

"""
Root GraphQL Mutation covering Auth, Profile, Follow, Friends, Blacklist, Posts, Comments/Replies, Reactions, Notifications, and Chat.
Public auth entrypoints (register, verifyAccount, login, loginWithGoogle, sendOtp, requestPasswordReset, resetPassword, verifyTwoStepLogin, refreshToken) do not require an access token; all other mutations enforce JWT authentication.
"""
type Mutation {
${authMutationFields}
${userMutationFields}
${postMutationFields}
${commentMutationFields}
${reactionMutationFields}
${notificationMutationFields}
${chatMutationFields}
}
`;
