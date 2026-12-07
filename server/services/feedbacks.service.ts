import jwt from 'jsonwebtoken';
import { Op, col, fn } from 'sequelize';
import { Feedback, User, FeedbackLike } from '../models';
import type { FeedbackStatus } from '../models/Feedback';
import { pickFields } from '../utils/sanitize';
import { JWT_SECRET } from '../middleware/auth';
import { parsePagination, buildPaginationMeta, PaginationMeta } from '../utils/pagination';
import { AuthUserPayload } from '../types/express';

export async function listPublicFeedbacks(query: Record<string, unknown> = {}): Promise<{ data: Array<Record<string, unknown> & { likesCount: number }>; meta: PaginationMeta; fallback: boolean }> {
  const { page, limit, offset } = parsePagination(query);
  const whereClause: Record<string, unknown> = { isPublished: true };
  if (typeof query.status === 'string' && ['received', 'in_progress', 'answered'].includes(query.status)) {
    whereClause.status = query.status;
  }

  try {
    const { rows, count } = await Feedback.findAndCountAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
      attributes: ['id', 'name', 'type', 'message', 'status', 'adminResponse', 'answeredAt', 'createdAt', 'userId'],
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'username', 'is_president', 'is_representant', 'is_membre_adei', 'is_bureau_adei'],
        required: false
      }],
      limit,
      offset
    });
    const likeRows = rows.length
      ? (await FeedbackLike.findAll({
          attributes: ['feedbackId', [fn('COUNT', col('id')), 'likesCount']],
          where: { feedbackId: { [Op.in]: rows.map((row) => row.id) } },
          group: ['feedbackId'],
          raw: true
        })) as unknown as Array<{ feedbackId: number; likesCount: number | string }>
      : [];
    const likesByFeedback = new Map(likeRows.map((row) => [Number(row.feedbackId), Number(row.likesCount)]));
    const data = rows.map((row) => ({
      ...row.get({ plain: true }),
      likesCount: likesByFeedback.get(row.id) ?? 0
    }));
    return { data, meta: buildPaginationMeta(count, page, limit), fallback: false };
  } catch {
    const { rows, count } = await Feedback.findAndCountAll({
      where: { isPublished: true },
      order: [['createdAt', 'DESC']],
      attributes: ['id', 'name', 'type', 'message', 'createdAt'],
      limit,
      offset
    });
    const data = rows.map((row) => ({ ...row.get({ plain: true }), likesCount: 0 }));
    return { data, meta: buildPaginationMeta(count, page, limit), fallback: true };
  }
}

/**
 * Retourne les feedbacks publiés traités ("Vous avez demandé, nous l'avons fait").
 */
export async function listAchievements(limit = 20): Promise<Feedback[]> {
  return Feedback.findAll({
    where: {
      isPublished: true,
      status: { [Op.in]: ['in_progress', 'answered'] }
    },
    attributes: ['id', 'name', 'type', 'message', 'status', 'adminResponse', 'answeredAt', 'createdAt'],
    order: [['answeredAt', 'DESC'], ['updatedAt', 'DESC']],
    limit: Math.min(50, Math.max(1, limit))
  });
}

export async function listAllFeedbacks(query: Record<string, unknown> = {}): Promise<{ data: Feedback[]; meta: PaginationMeta }> {
  const { page, limit, offset } = parsePagination(query);
  const { rows, count } = await Feedback.findAndCountAll({
    order: [['createdAt', 'DESC']],
    include: [{
      model: User,
      as: 'user',
      attributes: ['id', 'username', 'email', 'is_president', 'is_representant', 'is_membre_adei', 'is_bureau_adei'],
      required: false
    }],
    limit,
    offset
  });
  return { data: rows, meta: buildPaginationMeta(count, page, limit) };
}

export async function createFeedback(body: Record<string, unknown>, token?: string | null): Promise<Feedback> {
  const data = pickFields(body, 'feedbacks');
  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as AuthUserPayload;
      const targetUserId = decoded.id || decoded.userId;
      if (targetUserId) {
        const userExists = await User.findByPk(targetUserId, { attributes: ['id'] });
        if (userExists) {
          data.userId = targetUserId;
        }
      }
    } catch {
      // Token invalide ou utilisateur introuvable : feedback anonyme autorisé
    }
  }
  try {
    return await Feedback.create(data);
  } catch (err: unknown) {
    const errObj = err as { name?: string; parent?: { code?: string } };
    if (errObj?.name === 'SequelizeUniqueConstraintError' || errObj?.parent?.code === '23505') {
      try {
        await Feedback.sequelize?.query(
          "SELECT setval('feedbacks_id_seq', COALESCE((SELECT MAX(id) FROM feedbacks), 0) + 1, false);"
        );
        return await Feedback.create(data);
      } catch {
        // En cas d'échec du retry, relancer l'erreur initiale
      }
    }
    throw err;
  }
}

export async function markAsRead(id: string | number): Promise<Feedback | null> {
  const [updated] = await Feedback.update({ read: true }, { where: { id } });
  return updated ? Feedback.findByPk(id) : null;
}

export async function setPublished(id: string | number, isPublished?: unknown): Promise<Feedback | null> {
  const feedback = await Feedback.findByPk(id);
  if (!feedback) return null;
  const nextStatus = typeof isPublished === 'boolean' ? isPublished : !feedback.isPublished;
  await feedback.update({ isPublished: nextStatus });
  return feedback;
}

export async function updateFeedbackStatus(
  id: string | number,
  input: { status: FeedbackStatus; adminResponse?: string | null; isPublished?: boolean }
): Promise<Feedback | null> {
  const feedback = await Feedback.findByPk(id);
  if (!feedback) return null;

  const updates: Record<string, unknown> = {
    status: input.status,
    read: true,
    answeredAt: input.status === 'answered' ? (feedback.answeredAt || new Date()) : null
  };
  if (input.adminResponse !== undefined) {
    updates.adminResponse = input.adminResponse ? input.adminResponse.trim() : null;
  }
  if (typeof input.isPublished === 'boolean') {
    updates.isPublished = input.isPublished;
  }

  await feedback.update(updates);
  return feedback;
}

export async function deleteFeedback(id: string | number): Promise<boolean> {
  return (await Feedback.destroy({ where: { id } })) > 0;
}

export async function toggleLike(feedbackId: string | number, userId: number): Promise<{ liked: boolean; likesCount: number }> {
  const numericFeedbackId = Number(feedbackId);
  const existing = await FeedbackLike.findOne({ where: { feedbackId: numericFeedbackId, userId } });
  if (existing) {
    await existing.destroy();
  } else {
    await FeedbackLike.create({ feedbackId: numericFeedbackId, userId });
  }
  const likesCount = await FeedbackLike.count({ where: { feedbackId: numericFeedbackId } });
  return { liked: !existing, likesCount };
}
