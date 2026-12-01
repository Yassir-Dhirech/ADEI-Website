import { Router } from 'express';
import * as cronController from '../controllers/cron.controller';

const router = Router();

router.get('/event-reminders', cronController.requireCronSecret, cronController.triggerEventReminders);
router.post('/event-reminders', cronController.requireCronSecret, cronController.triggerEventReminders);

router.get('/weekly-digest', cronController.requireCronSecret, cronController.triggerWeeklyDigest);
router.post('/weekly-digest', cronController.requireCronSecret, cronController.triggerWeeklyDigest);

export default router;
