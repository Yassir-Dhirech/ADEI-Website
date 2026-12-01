import { Router } from 'express';
import * as filieresController from '../controllers/filieres.controller';
import { authMiddleware, adminMiddleware, optionalAuthMiddleware } from '../middleware/auth';
import { asyncWrapper } from '../middleware/errorHandler';
import { validate } from '../middleware/validate';
import { createLimiter } from '../middleware/rateLimiter';
import {
  driveReportCreateSchema,
  driveReportStatusSchema,
  filiereCreateSchema,
  filiereUpdateSchema
} from '../validators/schemas';

const router = Router();

const driveReportLimiter = createLimiter({
  prefix: 'rl:drive_report:',
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Trop de signalements envoyés, veuillez réessayer plus tard.'
});

router.get('/', asyncWrapper(filieresController.getAll));
router.get('/reports', authMiddleware, adminMiddleware, asyncWrapper(filieresController.getDriveReports));
router.patch('/reports/:reportId', authMiddleware, adminMiddleware, validate(driveReportStatusSchema), asyncWrapper(filieresController.updateDriveReportStatus));
router.post('/:id/report-drive', driveReportLimiter, optionalAuthMiddleware, validate(driveReportCreateSchema), asyncWrapper(filieresController.reportBrokenDrive));
router.post('/', authMiddleware, adminMiddleware, validate(filiereCreateSchema), filieresController.create);
router.put('/:id', authMiddleware, adminMiddleware, validate(filiereUpdateSchema), filieresController.update);
router.delete('/:id', authMiddleware, adminMiddleware, filieresController.remove);

export default router;
