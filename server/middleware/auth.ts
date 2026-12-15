import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import env from '../config/env';
import { getActiveSessionUser } from '../services/session.service';

export const JWT_SECRET = env.JWT_SECRET;

function readAccessToken(req: Request): { id: number; sessionVersion: number } | null {
  const cookieToken = req.cookies?.adei_token as string | undefined;
  const header = req.headers.authorization;
  const bearer = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  const token = cookieToken || bearer;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (typeof payload === 'string' || payload.type !== 'access' ||
        !Number.isSafeInteger(payload.id) || payload.id <= 0 ||
        !Number.isSafeInteger(payload.sessionVersion) || payload.sessionVersion < 0) return null;
    return { id: payload.id, sessionVersion: payload.sessionVersion };
  } catch {
    return null;
  }
}

export const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void | Response> => {
  res.setHeader('Cache-Control', 'private, no-store');
  const token = readAccessToken(req);
  if (!token) return res.status(401).json({ success: false, message: 'Session invalide, veuillez vous reconnecter' });
  try {
    const user = await getActiveSessionUser(token.id, token.sessionVersion);
    if (!user) return res.status(401).json({ success: false, message: 'Session expirée, veuillez vous reconnecter' });
    req.user = user;
  } catch {
    return res.status(503).json({ success: false, message: 'Service d’authentification temporairement indisponible' });
  }
  next();
};

export const adminMiddleware = (req: Request, res: Response, next: NextFunction): void | Response => {
  if (req.user?.role === 'admin') return next();
  return res.status(403).json({ success: false, message: 'Accès administrateur requis' });
};

export const optionalAuthMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  res.vary('Cookie');
  res.vary('Authorization');
  const token = readAccessToken(req);
  if (token) {
    try {
      const user = await getActiveSessionUser(token.id, token.sessionVersion);
      if (user) {
        req.user = user;
        res.setHeader('Cache-Control', 'private, no-store');
      }
    } catch {
      // Les routes publiques restent accessibles sans session.
    }
  }
  next();
};
