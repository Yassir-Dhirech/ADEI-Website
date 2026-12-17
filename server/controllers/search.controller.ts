import { Request, Response } from 'express';
const logger = require('../utils/logger');
import * as searchService from '../services/search.service';
import { sendSuccess, sendError } from '../utils/response';

export const globalSearch = async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 8;
    const results = await searchService.searchAll(q, limit);
    const total =
      results.news.length +
      results.events.length +
      results.clubs.length +
      results.drives.length;

    return sendSuccess(res, results, {
      meta: { query: q.trim(), total }
    });
  } catch (err) {
    logger.error('[search.controller error]', err);
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la recherche globale');
  }
};
