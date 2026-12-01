import { Router } from 'express';
import * as ogController from '../controllers/og.controller';

const router = Router();

router.get('/news/:id', ogController.getNewsOg);
router.get('/events/:id', ogController.getEventOg);

export default router;
