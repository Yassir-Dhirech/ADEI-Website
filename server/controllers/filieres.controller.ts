import { Request, Response } from 'express';
const logger = require('../utils/logger');
import * as filieresService from '../services/filieres.service';
import { sendSuccess, sendError } from '../utils/response';
import { logAction } from '../services/audit.service';
import { escapeEmailHtml, PORTAL_URL, sendInstitutionalEmail } from '../services/notification.service';

export const getAll = async (_req: Request, res: Response) => {
  const data = await filieresService.listFilieres();
  return sendSuccess(res, data, { meta: { total: data.length } });
};

export const create = async (req: Request, res: Response) => {
  try {
    const filiere = await filieresService.createFiliere(req.body);
    return sendSuccess(res, filiere, { status: 201, message: 'Filière créée avec succès!' });
  } catch (error: unknown) {
    const err = error as { name?: string; errors?: Array<{ message: string }> };
    if (err?.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 400, 'CONFLICT', 'Cette abréviation existe déjà. Veuillez choisir une autre abréviation.');
    }
    if (err?.name === 'SequelizeValidationError' && err.errors) {
      return sendError(res, 400, 'VALIDATION_ERROR', `Erreur de validation: ${err.errors.map((e) => e.message).join(', ')}`);
    }
    logger.error('[filieres.controller.create error]', error);
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la création de la filière - Veuillez réessayer');
  }
};

export const update = async (req: Request, res: Response) => {
  try {
    const filiere = await filieresService.updateFiliere(String(req.params.id), req.body);
    if (!filiere) return sendError(res, 404, 'NOT_FOUND', 'Filière non trouvée - Impossible de modifier cette filière');
    return sendSuccess(res, filiere, { message: 'Filière modifiée avec succès!' });
  } catch (error: unknown) {
    const err = error as { name?: string; errors?: Array<{ message: string }> };
    if (err?.name === 'SequelizeUniqueConstraintError') {
      return sendError(res, 400, 'CONFLICT', 'Cette abréviation existe déjà. Veuillez choisir une autre abréviation.');
    }
    if (err?.name === 'SequelizeValidationError' && err.errors) {
      return sendError(res, 400, 'VALIDATION_ERROR', `Erreur de validation: ${err.errors.map((e) => e.message).join(', ')}`);
    }
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la mise à jour de la filière - Veuillez réessayer');
  }
};

export const remove = async (req: Request, res: Response) => {
  try {
    const ok = await filieresService.deleteFiliere(String(req.params.id));
    if (!ok) return sendError(res, 404, 'NOT_FOUND', 'Filière non trouvée');
    return sendSuccess(res, null, { message: 'Filière supprimée' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la suppression de la filière');
  }
};

export const reportBrokenDrive = async (req: Request, res: Response) => {
  try {
    const filiereId = String(req.params.id);
    const reporterId = req.user?.id || req.user?.userId || null;
    const result = await filieresService.reportBrokenDriveLink(filiereId, reporterId ? Number(reporterId) : null, req.body);
    if (!result.ok) {
      return sendError(res, result.status || 404, 'NOT_FOUND', result.message || 'Filière non trouvée');
    }

    if (!result.deduplicated && result.filiere) {
      const adminTarget = process.env.ADEI_ADMIN_EMAIL || process.env.SMTP_USER;
      if (adminTarget) {
        void sendInstitutionalEmail({
          to: adminTarget,
          subject: `[ADEI Drives] Lien cassé signalé (${result.filiere.abbreviation} · ${req.body.level})`,
          title: 'Signalement de lien Drive mort',
          bodyContent: `
            <p>Un étudiant a signalé un lien Drive potentiellement inaccessible :</p>
            <ul>
              <li><strong>Filière :</strong> ${escapeEmailHtml(result.filiere.name)} (${escapeEmailHtml(req.body.level)})</li>
              <li><strong>Libellé :</strong> ${escapeEmailHtml(req.body.label)}</li>
              <li><strong>URL :</strong> ${escapeEmailHtml(req.body.url)}</li>
              ${req.body.reason ? `<li><strong>Détail :</strong> ${escapeEmailHtml(req.body.reason)}</li>` : ''}
            </ul>
          `,
          actionButton: { label: 'Gérer les Drives Filières', url: `${PORTAL_URL}/admin/filieres` }
        });
      }
    }

    return sendSuccess(res, result.report, {
      status: result.deduplicated ? 200 : 201,
      message: result.deduplicated
        ? 'Ce lien a déjà été signalé et est en attente de correction par le bureau ADEI.'
        : 'Merci ! Le lien cassé a bien été signalé au bureau ADEI.'
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors du signalement du lien Drive');
  }
};

export const getDriveReports = async (_req: Request, res: Response) => {
  try {
    const reports = await filieresService.listDriveLinkReports();
    return sendSuccess(res, reports, { meta: { total: reports.length } });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la récupération des signalements Drive');
  }
};

export const updateDriveReportStatus = async (req: Request, res: Response) => {
  try {
    const reportId = String(req.params.reportId);
    const adminId = Number(req.user!.id || req.user!.userId!);
    const { status } = req.body;

    const updated = await filieresService.updateDriveLinkReportStatus(reportId, adminId, status);
    if (!updated) return sendError(res, 404, 'NOT_FOUND', 'Signalement non trouvé');

    await logAction({
      userId: adminId,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'admin',
      action: 'DRIVE_REPORT_UPDATE',
      resourceType: 'drive_link_report',
      resourceId: reportId,
      details: { status, filiereId: updated.filiereId, url: updated.url },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, updated, { message: 'Signalement mis à jour avec succès' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la mise à jour du signalement');
  }
};
