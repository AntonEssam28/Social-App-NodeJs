import { Router } from "express";
import { authGuard } from "../../lib/auth/authGuard";
import container from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import type { ReactionController } from "./controller/reaction.controller";

export const reactionRouter = Router();
const reactionController = container.resolve<ReactionController>(TOKENS.reactionController);

reactionRouter.use(authGuard);
reactionRouter.put("/posts/:targetId", reactionController.reactToPost);
reactionRouter.delete("/posts/:targetId", reactionController.unreactToPost);
reactionRouter.put("/comments/:targetId", reactionController.reactToComment);
reactionRouter.delete("/comments/:targetId", reactionController.unreactToComment);
