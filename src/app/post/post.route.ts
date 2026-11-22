import { Router } from "express";
import { authGuard } from "../../lib/auth/authGuard";
import container from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import type { PostController } from "./controller/post.controller";

export const postRouter = Router();
const postController = container.resolve<PostController>(TOKENS.postController);

postRouter.use(authGuard);

postRouter.post("/", postController.createPost);
postRouter.get("/", postController.getMyPosts);
postRouter.get("/:postId", postController.getPost);
postRouter.patch("/:postId", postController.updatePost);
postRouter.delete("/:postId", postController.deletePost);