import { Router } from 'express';
import * as feedbacksController from '../controllers/feedbacks.controller';
import { authMiddleware, adminMiddleware, optionalAuthMiddleware } from '../middleware/auth';
import { asyncWrapper } from '../middleware/errorHandler';
import { validate } from '../middleware/validate';
import { createLimiter } from '../middleware/rateLimiter';
import { feedbackCreateSchema, feedbackStatusUpdateSchema } from '../validators/schemas';

const router = Router();

const feedbackLimiter = createLimiter({
  prefix: 'rl:feedback:',
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Trop de feedbacks envoyés, veuillez réessayer plus tard.'
});

router.get('/public', asyncWrapper(feedbacksController.getPublic));
router.get('/achievements', asyncWrapper(feedbacksController.getAchievements));
router.get('/', authMiddleware, adminMiddleware, feedbacksController.getAll);
router.post('/', feedbackLimiter, optionalAuthMiddleware, validate(feedbackCreateSchema), feedbacksController.create);
router.put('/:id/read', authMiddleware, adminMiddleware, feedbacksController.markRead);
router.put('/:id/publish', authMiddleware, adminMiddleware, feedbacksController.publish);
router.patch('/:id/status', authMiddleware, adminMiddleware, validate(feedbackStatusUpdateSchema), feedbacksController.updateStatus);
router.post('/:id/like', authMiddleware, feedbacksController.toggleLike);
router.delete('/:id', authMiddleware, adminMiddleware, feedbacksController.remove);

export default router;
