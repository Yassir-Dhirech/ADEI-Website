import { Request, Response } from 'express';
import * as profileChangeRequestsService from '../services/profileChangeRequests.service';
import { ProfileChangeRequestError } from '../services/profileChangeRequests.service';
import { sendError, sendSuccess } from '../utils/response';

function handleError(res: Response, error: unknown, fallback: string) {
  if (error instanceof ProfileChangeRequestError) {
    const code = error.status === 409 ? 'CONFLICT' : error.status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST';
    return sendError(res, error.status, code, error.message);
  }
  if (error && typeof error === 'object' && 'name' in error && error.name === 'SequelizeUniqueConstraintError') {
    return sendError(res, 409, 'CONFLICT', 'Ce nom affiché est déjà utilisé par un autre compte.');
  }
  return sendError(res, 500, 'SERVER_ERROR', fallback);
}

export async function getMine(req: Request, res: Response) {
  try {
    const userId = Number(req.user!.id || req.user!.userId);
    const request = await profileChangeRequestsService.getMyLatestRequest(userId);
    return sendSuccess(res, request);
  } catch (error) {
    return handleError(res, error, 'Impossible de récupérer votre demande de modification.');
  }
}

export async function createMine(req: Request, res: Response) {
  try {
    const userId = Number(req.user!.id || req.user!.userId);
    const request = await profileChangeRequestsService.createRequest(userId, req.body);
    return sendSuccess(res, request, { status: 201, message: 'Votre demande a été envoyée à l’administration.' });
  } catch (error) {
    return handleError(res, error, 'Impossible d’envoyer votre demande.');
  }
}

export async function listPending(_req: Request, res: Response) {
  try {
    const requests = await profileChangeRequestsService.listPendingRequests();
    return sendSuccess(res, requests, { meta: { total: requests.length } });
  } catch (error) {
    return handleError(res, error, 'Impossible de récupérer les demandes de modification.');
  }
}

export async function review(req: Request, res: Response) {
  try {
    const adminId = Number(req.user!.id || req.user!.userId);
    const request = await profileChangeRequestsService.reviewRequest(Number(req.params.id), req.body.decision, {
      id: adminId,
      email: req.user?.email,
      role: req.user?.role,
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });
    return sendSuccess(res, request, { message: req.body.decision === 'approved' ? 'Modification approuvée.' : 'Demande refusée.' });
  } catch (error) {
    return handleError(res, error, 'Impossible de traiter cette demande.');
  }
}
