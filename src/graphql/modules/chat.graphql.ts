import { Types } from "mongoose";
import {
    emitNewMessageToUsers,
    emitPublicMessageToRoom,
    serializeMessageDocument
} from "../../lib/socket/socket";
import { requireAuth, requireValidObjectId } from "../context";
import {
    AnyRecord,
    resolveId,
    ResolverMap,
    runWithErrorMapping,
    toIsoDate
} from "./common.graphql";

export const chatTypeDefs = `#graphql
enum MessageScope {
    private
    public
}

"""
Private 1-to-1 or public/room chat message persisted in MongoDB.
For public messages, type = public, receiverId = null, and room defaults to "global".
"""
type Message {
    id: ID!
    type: MessageScope!
    room: String
    senderId: ID!
    receiverId: ID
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

input SendPublicMessageInput {
    content: String!
    room: String
}
`;

export const chatQueryFields = `#graphql
    messageHistory(withUserId: ID!, limit: Int = 50, offset: Int = 0): [Message!]!
    publicMessages(room: String = "global", limit: Int = 50, offset: Int = 0): [Message!]!
    publicRooms: [String!]!
    conversations: [ConversationSummary!]!
`;

export const chatMutationFields = `#graphql
    sendMessage(input: SendMessageInput!): Message!
    sendPrivateMessage(input: SendMessageInput!): Message!
    sendPublicMessage(input: SendPublicMessageInput!): Message!
    markConversationSeen(withUserId: ID!): Int!
`;

async function executeSendPrivateMessage(
    args: { input: { receiverId: string; content: string } },
    context: any
) {
    const authUser = requireAuth(context);
    requireValidObjectId(args.input?.receiverId, "receiverId");
    const saved = await context.services.chatService.sendPrivateMessage(
        authUser.id,
        args.input.receiverId,
        args.input.content
    );
    const plain = saved.toObject();
    emitNewMessageToUsers(serializeMessageDocument(saved));
    return plain;
}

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

        publicMessages: (
            _parent,
            args: { room?: string; limit?: number; offset?: number },
            context
        ) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.chatService.getPublicMessages(
                    authUser.id,
                    args.room ?? "global",
                    args.limit ?? 50,
                    args.offset ?? 0
                );
            }),

        publicRooms: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                requireAuth(context);
                return context.services.chatService.getPublicRooms();
            }),

        conversations: (_parent, _args, context) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                return context.services.chatService.getConversations(authUser.id);
            })
    },

    Mutation: {
        sendMessage: (_parent, args: { input: { receiverId: string; content: string } }, context) =>
            runWithErrorMapping(() => executeSendPrivateMessage(args, context)),

        sendPrivateMessage: (
            _parent,
            args: { input: { receiverId: string; content: string } },
            context
        ) => runWithErrorMapping(() => executeSendPrivateMessage(args, context)),

        sendPublicMessage: (
            _parent,
            args: { input: { content: string; room?: string | null } },
            context
        ) =>
            runWithErrorMapping(async () => {
                const authUser = requireAuth(context);
                const saved = await context.services.chatService.sendPublicMessage(
                    authUser.id,
                    args.input?.content,
                    args.input?.room ?? "global"
                );
                const plain = saved.toObject();
                emitPublicMessageToRoom(serializeMessageDocument(saved));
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
        type: (parent: AnyRecord) => (parent.type === "public" ? "public" : "private"),
        room: (parent: AnyRecord) => (parent.room ? String(parent.room) : null),
        senderId: (parent: AnyRecord) => String(parent.senderId),
        receiverId: (parent: AnyRecord) =>
            parent.receiverId ? String(parent.receiverId) : null,
        sender: async (parent: AnyRecord, _args, context) => {
            if (parent.sender) return parent.sender;
            const senderId = new Types.ObjectId(String(parent.senderId));
            const user = await context.repositories.userRepository.getOne({ _id: senderId });
            return user ? user.toObject() : null;
        },
        receiver: async (parent: AnyRecord, _args, context) => {
            if (parent.receiver) return parent.receiver;
            if (!parent.receiverId) return null;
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
