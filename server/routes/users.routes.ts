import { Router } from 'express';
import * as usersController from '../controllers/users.controller';
import * as profileChangeRequestsController from '../controllers/profileChangeRequests.controller';
import { authMiddleware, adminMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { createLimiter } from '../middleware/rateLimiter';
import {
  changePasswordSchema,
  createUserSchema,
  digestPreferencesSchema,
  profileChangeRequestSchema,
  reviewProfileChangeRequestSchema,
  updateUserSchema
} from '../validators/schemas';

const router = Router();
const profileChangeRequestLimiter = createLimiter({
  prefix: 'rl:profile_change_request:',
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Trop de demandes de modification. Réessayez dans une heure.'
});

router.get('/me', authMiddleware, usersController.getMe);
router.patch('/me/preferences', authMiddleware, validate(digestPreferencesSchema), usersController.updateMyPreferences);
router.get('/me/profile-change-request', authMiddleware, profileChangeRequestsController.getMine);
router.post('/me/profile-change-request', authMiddleware, profileChangeRequestLimiter, validate(profileChangeRequestSchema), profileChangeRequestsController.createMine);
router.get('/password-security', authMiddleware, usersController.getPasswordSecurity);
router.post('/change-password', authMiddleware, validate(changePasswordSchema), usersController.changePassword);

router.get('/profile-change-requests', authMiddleware, adminMiddleware, profileChangeRequestsController.listPending);
router.patch('/profile-change-requests/:id', authMiddleware, adminMiddleware, validate(reviewProfileChangeRequestSchema), profileChangeRequestsController.review);

router.get('/', authMiddleware, adminMiddleware, usersController.getAll);
router.post('/', authMiddleware, adminMiddleware, validate(createUserSchema), usersController.create);
router.put('/:id', authMiddleware, adminMiddleware, validate(updateUserSchema), usersController.update);
router.delete('/:id', authMiddleware, adminMiddleware, usersController.remove);
router.patch('/:id/status', authMiddleware, adminMiddleware, usersController.updateStatus);
router.post('/:id/revoke-sessions', authMiddleware, adminMiddleware, usersController.revokeSessions);

export default router;
