import { Router } from "express";
import { authGuard } from "../../lib/auth/authGuard";
import container from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import type { ChatController } from "./controller/chat.controller";

export const chatRouter = Router();
const chatController = container.resolve<ChatController>(TOKENS.chatController);

chatRouter.use(authGuard);

// Private 1-to-1 messaging
chatRouter.get("/conversations", chatController.getConversations);
chatRouter.post("/private", chatController.sendPrivateMessage);
chatRouter.post("/private/:receiverId", chatController.sendPrivateMessage);
chatRouter.get("/private/:withUserId", chatController.getPrivateHistory);
chatRouter.patch("/private/:withUserId/seen", chatController.markConversationSeen);

// Public / Room messaging (defaults to "global" room)
chatRouter.get("/public/rooms", chatController.getPublicRooms);
chatRouter.post("/public", chatController.sendPublicMessage);
chatRouter.post("/public/:room", chatController.sendPublicMessage);
chatRouter.get("/public", chatController.getPublicMessages);
chatRouter.get("/public/:room", chatController.getPublicMessages);
