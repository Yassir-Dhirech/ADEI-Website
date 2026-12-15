import { Request, Response } from 'express';
import { User } from '../models';
import * as usersService from '../services/users.service';
import * as clubsService from '../services/clubs.service';
import { sendSuccess, sendError } from '../utils/response';
import { sendAccountApprovalEmail } from '../services/otp.service';
import { logAction } from '../services/audit.service';

export const getMe = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const user = await usersService.getProfile(userId);
    if (!user) return sendError(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé');
    return sendSuccess(res, user);
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la récupération du profil utilisateur');
  }
};

export const getPasswordSecurity = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const user = await usersService.getPasswordSecurity(userId);
    if (!user) return sendError(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé');
    return sendSuccess(res, { lastPasswordChange: user.lastPasswordChange });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la récupération des informations de sécurité');
  }
};

export const changePassword = async (req: Request, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user!.id || req.user!.userId!;
    const result = await usersService.changePassword(userId, currentPassword, newPassword);
    if (!result.ok) {
      return sendError(res, result.status, result.status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST', result.message || 'Erreur');
    }

    await logAction({
      userId: Number(userId),
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'user',
      action: 'PASSWORD_CHANGE',
      resourceType: 'user',
      resourceId: userId,
      details: { note: 'Changement de mot de passe utilisateur' },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, null, { message: 'Mot de passe modifié avec succès' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la modification du mot de passe');
  }
};

export const updateMyPreferences = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const user = await User.findByPk(userId);
    if (!user) return sendError(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé');

    const { digestSubscribed } = req.body as { digestSubscribed: boolean };
    await user.update({ digestSubscribed });

    return sendSuccess(
      res,
      { digestSubscribed: user.digestSubscribed },
      {
        message: digestSubscribed
          ? 'Abonnement au digest hebdomadaire activé.'
          : 'Désabonnement du digest hebdomadaire enregistré.'
      }
    );
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la mise à jour des préférences');
  }
};

export const getAll = async (_req: Request, res: Response) => {
  try {
    const users = await usersService.listUsers();
    return sendSuccess(res, users, { meta: { total: users.length } });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la récupération des utilisateurs');
  }
};

export const create = async (req: Request, res: Response) => {
  try {
    const result = await usersService.createUser(req.body);
    if (result.conflict) return sendError(res, 400, 'CONFLICT', "Ce nom d'utilisateur ou cet email existe déjà");
    return sendSuccess(res, result.user, { status: 201, message: 'Utilisateur créé avec succès!' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la création de l'utilisateur");
  }
};

export const update = async (req: Request, res: Response) => {
  try {
    const user = await usersService.updateUser(String(req.params.id), req.body);
    if (!user) return sendError(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé');
    return sendSuccess(res, user, { message: 'Utilisateur modifié avec succès!' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la mise à jour de l'utilisateur");
  }
};

export const remove = async (req: Request, res: Response) => {
  try {
    const result = await usersService.deleteUser(String(req.params.id));
    if (result.lastAdmin) return sendError(res, 400, 'BAD_REQUEST', 'Impossible de supprimer le dernier administrateur');
    if (!result.deleted) return sendError(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé');

    const currentAdminId = req.user?.id || req.user?.userId;
    const targetUserId = String(req.params.id);
    await logAction({
      userId: currentAdminId ? Number(currentAdminId) : null,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'admin',
      action: 'USER_DELETE',
      resourceType: 'user',
      resourceId: targetUserId,
      details: { targetUserId },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, null, { message: 'Utilisateur supprimé' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la suppression de l'utilisateur");
  }
};

export const updateStatus = async (req: Request, res: Response) => {
  try {
    const { status, role, is_president, is_representant } = req.body;
    if (!status || !['active', 'rejected', 'pending'].includes(status)) {
      return sendError(res, 400, 'BAD_REQUEST', 'Statut invalide (active, rejected ou pending)');
    }

    const user = await usersService.updateUser(String(req.params.id), {
      status,
      ...(role ? { role } : {}),
      ...(typeof is_president === 'boolean' ? { is_president } : {}),
      ...(typeof is_representant === 'boolean' ? { is_representant } : {})
    });

    if (!user) return sendError(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé');
    if (status === 'active' && user.is_president) {
      await clubsService.assignRequestedClubIfExact(user);
    }
    if (status === 'active' && user.email) {
      void sendAccountApprovalEmail(user.email, user.username);
    }

    const currentAdminId = req.user?.id || req.user?.userId;
    await logAction({
      userId: currentAdminId ? Number(currentAdminId) : null,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'admin',
      action: status === 'active' ? 'USER_APPROVE' : (status === 'rejected' ? 'USER_REJECT' : 'USER_STATUS_UPDATE'),
      resourceType: 'user',
      resourceId: user.id,
      details: {
        targetUsername: user.username,
        targetEmail: user.email,
        newStatus: status,
        newRole: role || user.role,
        is_president: user.is_president,
        is_representant: user.is_representant
      },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
      strict: true // Critical governance operation: abort request if audit write fails
    });

    return sendSuccess(res, user, { message: `Compte mis à jour avec succès : ${status}` });

  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la mise à jour du statut");
  }
};

export const revokeSessions = async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) return sendError(res, 400, 'BAD_REQUEST', 'Identifiant invalide');
  try {
    const user = await User.findByPk(id, { attributes: ['id'] });
    if (!user) return sendError(res, 404, 'NOT_FOUND', 'Utilisateur non trouvé');
    await user.increment('sessionVersion');
    await logAction({
      userId: req.user!.id,
      actorEmail: req.user!.email,
      actorRole: req.user!.role,
      action: 'USER_SESSIONS_REVOKED',
      resourceType: 'user',
      resourceId: id,
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });
    return sendSuccess(res, null, { message: 'Sessions révoquées' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Impossible de révoquer les sessions');
  }
};
