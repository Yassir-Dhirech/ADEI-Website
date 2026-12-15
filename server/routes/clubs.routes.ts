import { Router } from 'express';
import * as clubsController from '../controllers/clubs.controller';
import { upload, validateUploadedFiles } from '../config/upload';
import { authMiddleware, adminMiddleware, optionalAuthMiddleware } from '../middleware/auth';
import { asyncWrapper } from '../middleware/errorHandler';
import { validate } from '../middleware/validate';
import { createLimiter } from '../middleware/rateLimiter';
import {
  clubApplicationDecisionSchema,
  clubCreateSchema,
  clubJoinSchema,
  guestClubApplicationSchema,
  guestClubApplicationDecisionSchema,
  clubUpdateSchema
} from '../validators/schemas';

const router = Router();

const joinClubLimiter = createLimiter({
  prefix: 'rl:club_join:',
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Trop de candidatures envoyées, veuillez patienter quelques minutes.'
});
const guestClubJoinLimiter = createLimiter({
  prefix: 'rl:guest_club_join:',
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Trop de candidatures envoyées. Réessayez dans quelques minutes.'
});

// Routes publiques
router.get('/', optionalAuthMiddleware, asyncWrapper(clubsController.getAll));

// Candidatures étudiantes & espace Président de club
router.get('/my-club', authMiddleware, asyncWrapper(clubsController.getMyClub));
router.get('/my-applications', authMiddleware, asyncWrapper(clubsController.getMyApplications));
router.post('/:id/join', authMiddleware, joinClubLimiter, validate(clubJoinSchema), asyncWrapper(clubsController.joinClub));
router.post('/:id/apply-guest', guestClubJoinLimiter, validate(guestClubApplicationSchema), asyncWrapper(clubsController.joinClubAsGuest));
router.get('/:id/applications', authMiddleware, asyncWrapper(clubsController.getApplications));
router.patch('/:id/applications/:memberId', authMiddleware, validate(clubApplicationDecisionSchema), asyncWrapper(clubsController.reviewApplication));
router.patch('/:id/applications/guest/:applicationId', authMiddleware, validate(guestClubApplicationDecisionSchema), asyncWrapper(clubsController.reviewGuestApplication));
router.put('/:id/propose-update', authMiddleware, upload.single('image'), validateUploadedFiles, asyncWrapper(clubsController.proposeUpdate));

// Modération ADEI Admin
router.post('/:id/approve-update', authMiddleware, adminMiddleware, asyncWrapper(clubsController.approveUpdate));
router.post('/:id/reject-update', authMiddleware, adminMiddleware, asyncWrapper(clubsController.rejectUpdate));

// Administration générale des clubs
router.post('/', authMiddleware, adminMiddleware, upload.single('image'), validateUploadedFiles, validate(clubCreateSchema), clubsController.create);
router.put('/:id', authMiddleware, adminMiddleware, upload.single('image'), validateUploadedFiles, validate(clubUpdateSchema), clubsController.update);
router.delete('/:id', authMiddleware, adminMiddleware, clubsController.remove);

export default router;
