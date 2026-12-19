import { Transaction } from 'sequelize';
import { AuditLog, ProfileChangeRequest, ProfileChangeValues, User, sequelize } from '../models';

export class ProfileChangeRequestError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function getMyLatestRequest(userId: number) {
  return ProfileChangeRequest.findOne({
    where: { userId },
    order: [['createdAt', 'DESC']]
  });
}

export async function createRequest(userId: number, proposedProfile: ProfileChangeValues) {
  const user = await User.findByPk(userId, { attributes: ['id', 'username', 'phone', 'filiere', 'classe'] });
  if (!user) throw new ProfileChangeRequestError(404, 'Utilisateur non trouvé');

  const pending = await ProfileChangeRequest.findOne({ where: { userId, status: 'pending' } });
  if (pending) throw new ProfileChangeRequestError(409, 'Une demande de modification est déjà en attente.');

  const isUnchanged = user.username === proposedProfile.username
    && (user.phone || null) === proposedProfile.phone
    && (user.filiere || null) === proposedProfile.filiere
    && (user.classe || null) === proposedProfile.classe;
  if (isUnchanged) throw new ProfileChangeRequestError(400, 'Les informations proposées sont identiques à votre profil actuel.');

  try {
    return await ProfileChangeRequest.create({ userId, proposedProfile });
  } catch (error) {
    // The partial unique index closes the race where two requests arrive together.
    if (error && typeof error === 'object' && 'name' in error && error.name === 'SequelizeUniqueConstraintError') {
      throw new ProfileChangeRequestError(409, 'Une demande de modification est déjà en attente.');
    }
    throw error;
  }
}

export async function listPendingRequests() {
  return ProfileChangeRequest.findAll({
    where: { status: 'pending' },
    include: [{ model: User, as: 'applicant', attributes: ['id', 'username', 'email', 'phone', 'filiere', 'classe'] }],
    order: [['createdAt', 'ASC']],
    limit: 100
  });
}

export async function reviewRequest(
  requestId: number,
  decision: 'approved' | 'rejected',
  actor: { id: number; email?: string | null; role?: string | null; ipAddress?: string | null; userAgent?: string | null }
) {
  if (!Number.isSafeInteger(requestId) || requestId <= 0) throw new ProfileChangeRequestError(400, 'Identifiant invalide');

  return sequelize.transaction(async (transaction: Transaction) => {
    const request = await ProfileChangeRequest.findByPk(requestId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });
    if (!request) throw new ProfileChangeRequestError(404, 'Demande introuvable');
    if (request.status !== 'pending') throw new ProfileChangeRequestError(409, 'Cette demande a déjà été traitée.');

    if (decision === 'approved') {
      const applicant = await User.findByPk(request.userId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!applicant) throw new ProfileChangeRequestError(404, 'Le compte associé à cette demande n’existe plus.');
      await applicant.update(request.proposedProfile, { transaction });
    }

    await request.update({ status: decision, reviewedBy: actor.id, reviewedAt: new Date() }, { transaction });
    await AuditLog.create({
      userId: actor.id,
      actorEmail: actor.email || null,
      actorRole: actor.role || 'admin',
      action: decision === 'approved' ? 'PROFILE_CHANGE_APPROVED' : 'PROFILE_CHANGE_REJECTED',
      resourceType: 'profile_change_request',
      resourceId: String(request.id),
      details: { targetUserId: request.userId, decision, changedFields: Object.keys(request.proposedProfile) },
      ipAddress: actor.ipAddress || null,
      userAgent: actor.userAgent || null
    }, { transaction });

    return request;
  });
}
