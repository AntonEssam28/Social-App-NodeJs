import { Types } from "mongoose";
import { requireAuth, requireValidObjectId } from "../context";
import {
    AnyRecord,
    resolveId,
    ResolverMap,
    runWithErrorMapping,
    toIsoDate
} from "./common.graphql";

export const notificationTypeDefs = `#graphql
"""
User notification with seen status and sender/recipient resolution.
"""
type Notification {
    id: ID!
    notificationId: ID!
    recipientId: ID!
    senderId: ID!
    sender: User
    recipient: User
    type: String!
    targetId: ID!
    isSeen: Boolean!
    createdAt: String!
}

type NotificationsPayload {
    notifications: [Notification!]!
    unseenCount: Int!
}
`;

export const notificationQueryFields = `#graphql
    notifications: NotificationsPayload!
`;

export const notificationMutationFields = `#graphql
    markNotificationSeen(notificationId: ID!): Notification!
    markAllNotificationsSeen: Int!
    deleteNotification(notificationId: ID!): ActionResult!
    deleteAllNotifications: DeleteCountPayload!
`;

export const notificationResolvers: ResolverMap = {
    Query: {
        notifications: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.notificationService.getMyNotifications(authUser.id);
            })
    },

    Mutation: {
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
            }),

        deleteAllNotifications: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const result = await context.services.notificationService.deleteAllNotifications(
                    authUser.id
                );
                return {
                    success: true,
                    deletedCount: result.deletedCount
                };
            })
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
        recipient: async (parent: AnyRecord, _args, context) => {
            if (parent.recipient) return parent.recipient;
            const recipientId = new Types.ObjectId(String(parent.recipient_id));
            const user = await context.repositories.userRepository.getOne({ _id: recipientId });
            return user ? user.toObject() : null;
        },
        targetId: (parent: AnyRecord) => String(parent.target_id),
        isSeen: (parent: AnyRecord) => Boolean(parent.is_seen ?? parent.is_read),
        createdAt: (parent: AnyRecord) => toIsoDate(parent.created_at ?? parent.createdAt)
    }
};
