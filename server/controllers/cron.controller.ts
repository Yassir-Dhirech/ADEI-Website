import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
const logger = require('../utils/logger');
import * as cronService from '../services/cron.service';
import { escapeEmailHtml } from '../services/notification.service';
import { sendSuccess, sendError } from '../utils/response';

function safeSecretEqual(expected: string, provided: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Middleware de protection des endpoints planifiés (Vercel Cron / GitHub Actions).
 */
export function requireCronSecret(req: Request, res: Response, next: NextFunction) {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) {
    return sendError(res, 503, 'CRON_NOT_CONFIGURED', 'CRON_SECRET non configuré sur le serveur.');
  }

  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const headerToken = typeof req.headers['x-cron-secret'] === 'string' ? req.headers['x-cron-secret'].trim() : '';
  const candidate = bearerToken || headerToken;

  if (!candidate || !safeSecretEqual(expectedSecret, candidate)) {
    return sendError(res, 401, 'UNAUTHORIZED', 'Jeton cron invalide ou manquant.');
  }

  return next();
}

export const triggerEventReminders = async (_req: Request, res: Response) => {
  try {
    const result = await cronService.runEventReminders();
    return sendSuccess(res, result, { message: 'Traitement des rappels 24h terminé.' });
  } catch (err) {
    logger.error('[cron.controller.triggerEventReminders]', err);
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de l’envoi des rappels d’événements');
  }
};

export const triggerWeeklyDigest = async (_req: Request, res: Response) => {
  try {
    const result = await cronService.runWeeklyDigest();
    return sendSuccess(res, result, { message: 'Traitement du digest hebdomadaire terminé.' });
  } catch (err) {
    logger.error('[cron.controller.triggerWeeklyDigest]', err);
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la diffusion du digest hebdomadaire');
  }
};

export const triggerGuestClubApplicationCleanup = async (_req: Request, res: Response) => {
  try {
    const result = await cronService.cleanupExpiredGuestClubApplications();
    return sendSuccess(res, result, { message: 'Nettoyage des anciennes candidatures terminé.' });
  } catch (err) {
    logger.error('[cron.controller.triggerGuestClubApplicationCleanup]', err);
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors du nettoyage des anciennes candidatures');
  }
};

export const unsubscribeDigest = async (req: Request, res: Response) => {
  try {
    const token =
      (typeof req.body?.token === 'string' ? req.body.token : '') ||
      (typeof req.query?.token === 'string' ? req.query.token : '');

    if (!token.trim()) {
      return sendError(res, 400, 'BAD_REQUEST', 'Jeton de désinscription requis.');
    }

    const result = await cronService.unsubscribeWeeklyDigest(token.trim());
    if (!result.ok) {
      return sendError(res, 400, 'INVALID_TOKEN', 'Lien de désinscription invalide ou expiré.');
    }

    if (req.method === 'GET' && !req.headers.accept?.includes('application/json')) {
      return res.status(200).type('html').send(`<!doctype html>
<html lang="fr">
<head><meta charset="utf-8" /><title>Désinscription confirmée — ADEI ENSA Fès</title></head>
<body style="font-family: system-ui, sans-serif; max-width: 480px; margin: 60px auto; text-align: center; color: #0f172a;">
  <h1>Désinscription confirmée</h1>
  <p>Votre adresse <strong>${escapeEmailHtml(result.email || '')}</strong> ne recevra plus le récapitulatif hebdomadaire de l'ADEI ENSA Fès.</p>
  <p><a href="/" style="color: #dc2626;">Retour au portail</a></p>
</body>
</html>`);
    }

    return sendSuccess(res, { unsubscribed: true, email: result.email }, {
      message: 'Vous êtes désormais désabonné(e) du digest hebdomadaire.'
    });
  } catch (err) {
    logger.error('[cron.controller.unsubscribeDigest]', err);
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la désinscription');
  }
};
