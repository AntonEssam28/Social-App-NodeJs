import { Router } from 'express';
import { authRouter } from './app/auth/auth.route';
import { userRouter } from './app/user/user.route';
import { postRouter } from './app/post/post.route';
import { commentRouter } from './app/comment/comment.route';

export const router = Router();

router.use('/auth', authRouter);
router.use('/users', userRouter);
router.use('/posts', postRouter);
router.use('/comments', commentRouter);

