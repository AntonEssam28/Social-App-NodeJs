import { Router } from "express";
import { multerUploadSingle } from "../../lib/media/multer";
import { authGuard } from "../../lib/auth/authGuard";
import container from "../../lib/di/container";
import { TOKENS } from "../../lib/di/tokens";
import type { UserController } from "./controller/user.controller";

export const userRouter = Router();
const userController = container.resolve<UserController>(TOKENS.userController);

userRouter.use(authGuard);

userRouter.get("/me",userController.getMyProfile);
userRouter.patch("/me",userController.updateProfile);
userRouter.patch("/me/privacy",userController.setProfilePrivacy);
userRouter.get("/search",userController.searchUsers);
userRouter.get("/suggestions",userController.getSuggestions);
userRouter.get("/follow-requests",userController.getFollowRequests);
userRouter.post("/follow-requests/:userId/accept",userController.acceptFollowRequest);
userRouter.post("/follow-requests/:userId/decline",userController.declineFollowRequest);
userRouter.get("/friend-requests",userController.getFriendRequests);
userRouter.get("/friend-requests/sent",userController.getSentFriendRequests);
userRouter.post("/friend-requests/:userId",userController.sendFriendRequest);
userRouter.post("/friend-requests/:userId/accept",userController.acceptFriendRequest);
userRouter.post("/friend-requests/:userId/decline",userController.declineFriendRequest);
userRouter.get("/friends",userController.getFriends);
userRouter.delete("/friends/:userId",userController.unfriendUser);
userRouter.get("/blacklist",userController.getBlockedUsers);
userRouter.post("/blacklist/:userId",userController.blockUser);
userRouter.delete("/blacklist/:userId",userController.unblockUser);
userRouter.post("/:userId/follow",userController.followUser);
userRouter.delete("/:userId/follow",userController.unfollowUser);
userRouter.post("/upload-profile-pic",multerUploadSingle("pp"),userController.uploadProfilePicture);
userRouter.post("/me/profile-picture/presigned-url",userController.generatePresignedUrl);
userRouter.delete("/me/profile-picture",userController.deleteProfilePicture);
userRouter.get("/:userId",userController.getProfile);
userRouter.post("/get-presigned-url",userController.generatePresignedUrl)