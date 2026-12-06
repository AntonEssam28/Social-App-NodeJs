import { Types } from "mongoose";
import { emitNewMessageToUsers } from "../../lib/socket/socket";
import { requireAuth, requireValidObjectId } from "../context";
import {
    AnyRecord,
    resolveId,
    ResolverMap,
    runWithErrorMapping,
    toIsoDate
} from "./common.graphql";

export const chatTypeDefs = `#graphql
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

type ConversationSummary {
    partnerId: ID!
    partner: User
    lastMessage: Message!
    unseenCount: Int!
}

input SendMessageInput {
    receiverId: ID!
    content: String!
}
`;

export const chatQueryFields = `#graphql
    messageHistory(withUserId: ID!, limit: Int = 50, offset: Int = 0): [Message!]!
    conversations: [ConversationSummary!]!
`;

export const chatMutationFields = `#graphql
    sendMessage(input: SendMessageInput!): Message!
    markConversationSeen(withUserId: ID!): Int!
`;

export const chatResolvers: ResolverMap = {
    Query: {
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

        conversations: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.chatService.getConversations(authUser.id);
            })
    },

    Mutation: {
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
            })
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

    ConversationSummary: {
        partnerId: (parent: AnyRecord) => String(parent.partnerId),
        partner: async (parent: AnyRecord, _args, context) => {
            if (parent.partner) return parent.partner;
            const partnerId = new Types.ObjectId(String(parent.partnerId));
            const doc = await context.repositories.userRepository.getOne({ _id: partnerId });
            return doc ? doc.toObject() : null;
        }
    }
};
