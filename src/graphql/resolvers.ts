import { mergeResolverMaps, ResolverMap } from "./modules/common.graphql";
import { authResolvers } from "./modules/auth.graphql";
import { userResolvers } from "./modules/user.graphql";
import { postResolvers } from "./modules/post.graphql";
import { commentResolvers } from "./modules/comment.graphql";
import { reactionResolvers } from "./modules/reaction.graphql";
import { notificationResolvers } from "./modules/notification.graphql";
import { chatResolvers } from "./modules/chat.graphql";

export const resolvers: ResolverMap = mergeResolverMaps(
    authResolvers,
    userResolvers,
    postResolvers,
    commentResolvers,
    reactionResolvers,
    notificationResolvers,
    chatResolvers
);
