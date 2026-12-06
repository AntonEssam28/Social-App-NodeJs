import { Router } from "express";
import { authGuard } from "../../lib/auth/authGuard";
import container from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import type { CommentController } from "./controller/comment.controller";

export const commentRouter = Router();
const commentController = container.resolve<CommentController>(TOKENS.commentController);

commentRouter.use(authGuard);

commentRouter.post("/", commentController.createComment);
commentRouter.post("/posts/:postId", commentController.createComment);
commentRouter.get("/posts/:postId", commentController.getPostComments);
commentRouter.get("/:commentId/replies", commentController.getCommentReplies);
commentRouter.get("/:commentId", commentController.getComment);
commentRouter.patch("/:commentId", commentController.updateComment);
commentRouter.delete("/:commentId", commentController.deleteComment);
