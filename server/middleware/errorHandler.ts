import multer from 'multer';
import { Request, Response, NextFunction, RequestHandler } from 'express';
import env from '../config/env';
import { reportServerError } from '../utils/monitoring';
import { UploadValidationError } from '../config/upload';

interface HttpError extends Error {
  type?: string;
  status?: number;
}

export const handleApiError = (error: Error, context = '') => {
  if (env.isProduction) {
    const safeName = /^[A-Za-z0-9_]{1,64}$/.test(error.name) ? error.name : 'Error';
    console.error('API error', { context, name: safeName });
  } else {
    console.error(`API Error in ${context}:`, {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
  }

  void reportServerError(error, context);

  return {
    success: false,
    message: 'Service temporairement indisponible. Veuillez réessayer plus tard.',
    code: 'SERVICE_ERROR'
  };
};

export const asyncWrapper = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown
): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch((error: Error) => {
      const context = getSafeRequestContext(req);
      const errorResponse = handleApiError(error, context);
      res.status(500).json(errorResponse);
    });
  };
};

function getSafeRequestContext(req: Request): string {
  const routePath = typeof req.route?.path === 'string' ? req.route.path : '';
  return `${req.method} ${req.baseUrl || ''}${routePath}`.trim() || req.method;
}

export const errorMiddleware = (err: HttpError, req: Request, res: Response, _next: NextFunction): Response => {
  if (err instanceof multer.MulterError || err instanceof UploadValidationError) {
    return res.status(err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({
      success: false,
      message: err.message || 'Erreur lors du téléchargement du fichier',
      code: 'UPLOAD_ERROR'
    });
  }
  if (err.type === 'entity.parse.failed' || err.status === 400) {
    return res.status(400).json({
      success: false,
      message: 'Requête JSON invalide',
      code: 'BAD_REQUEST'
    });
  }
  const context = getSafeRequestContext(req);
  const errorResponse = handleApiError(err, context);
  return res.status(500).json(errorResponse);
};

export const notFoundMiddleware = (_req: Request, res: Response): Response => {
  return res.status(404).json({
    success: false,
    message: 'Endpoint non trouvé',
    code: 'NOT_FOUND'
  });
};
