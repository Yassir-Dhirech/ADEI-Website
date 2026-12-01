import { Router } from 'express';
import * as searchController from '../controllers/search.controller';
import { createLimiter } from '../middleware/rateLimiter';

const router = Router();

const searchLimiter = createLimiter({
  prefix: 'rl:search:',
  windowMs: 60 * 1000,
  max: 60,
  message: 'Trop de requêtes de recherche, veuillez patienter un instant.'
});

router.get('/', searchLimiter, searchController.globalSearch);

export default router;
