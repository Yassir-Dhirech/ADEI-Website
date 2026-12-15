import { Request, Response, NextFunction } from 'express';
import env from '../config/env';

export function isAllowedOrigin(origin: string, allowWildcards = false): boolean {
  if (env.isDevelopment && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;
  return env.CORS_ORIGINS.some((allowed) => {
    if (allowed === origin) return true;
    if (!allowWildcards || !allowed.includes('*')) return false;
    const pattern = allowed.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${pattern}$`).test(origin);
  });
}

export function csrfProtection(req: Request, res: Response, next: NextFunction): void | Response {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const origin = req.get('Origin');
  const referer = req.get('Referer');
  const fetchSite = req.get('Sec-Fetch-Site');
  const hasCookie = Boolean(req.cookies?.adei_token);
  // Les clients serveur sans navigateur utilisent leur propre authentification.
  if (!origin && !referer && !fetchSite && !hasCookie) return next();

  let source = origin;
  if (!source && referer) {
    try { source = new URL(referer).origin; } catch { /* Origine invalide. */ }
  }
  // Les origines avec joker ne sont jamais suffisantes pour autoriser une mutation.
  if (!source || !isAllowedOrigin(source) || req.get('X-Requested-With') !== 'ADEI-Web') {
    return res.status(403).json({ success: false, message: 'Origine de la requête non autorisée', code: 'CSRF_REJECTED' });
  }
  next();
}
