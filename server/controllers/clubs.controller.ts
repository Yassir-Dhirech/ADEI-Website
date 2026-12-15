import { Request, Response } from 'express';
import * as clubsService from '../services/clubs.service';
import { Club } from '../models';
import { sendSuccess, sendError } from '../utils/response';
import { logAction } from '../services/audit.service';

export const getAll = async (req: Request, res: Response) => {
  try {
    const data = await clubsService.listClubs(req.user?.role === 'admin');
    return sendSuccess(res, data, { meta: { total: data.length } });
  } catch (err) {
    console.error('[clubs.controller.getAll error]:', err);
    return sendError(res, 500, 'SERVER_ERROR', err instanceof Error ? err.message : 'Erreur lors de la récupération des clubs');
  }
};

export const create = async (req: Request, res: Response) => {
  try {
    const club = await clubsService.createClub(req.body, req.file);
    return sendSuccess(res, club, { status: 201, message: 'Club créé avec succès!' });
  } catch (err) {
    console.error('[clubs.controller.create error]:', err);
    return sendError(res, 500, 'SERVER_ERROR', err instanceof Error ? err.message : 'Erreur lors de la création du club - Veuillez réessayer');
  }
};

export const update = async (req: Request, res: Response) => {
  try {
    const club = await clubsService.updateClub(String(req.params.id), req.body, req.file);
    if (!club) return sendError(res, 404, 'NOT_FOUND', 'Club non trouvé - Impossible de modifier ce club');
    return sendSuccess(res, club, { message: 'Club modifié avec succès!' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la mise à jour du club - Veuillez réessayer');
  }
};

export const remove = async (req: Request, res: Response) => {
  try {
    const clubId = String(req.params.id);
    const existing = await Club.findByPk(clubId);
    const ok = await clubsService.deleteClub(clubId);
    if (!ok) return sendError(res, 404, 'NOT_FOUND', 'Club non trouvé');

    const adminId = req.user?.id || req.user?.userId;
    await logAction({
      userId: adminId ? Number(adminId) : null,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'admin',
      action: 'CLUB_DELETE',
      resourceType: 'club',
      resourceId: clubId,
      details: { clubName: existing?.club || `Club #${clubId}` },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, null, { message: 'Club supprimé avec succès!' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la suppression du club');
  }
};

import {
  notifyAdminClubUpdateSubmission,
  notifyPresidentClubUpdateDecision,
  escapeEmailHtml,
  PORTAL_URL,
  sendInstitutionalEmail
} from '../services/notification.service';
import { canManageClub } from '../services/permissions.service';

export const getMyClub = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const club = await clubsService.findClubForUser(userId);
    if (!club) {
      return sendError(res, 404, 'NOT_FOUND', "Aucun club n'est actuellement rattaché à votre compte");
    }
    return sendSuccess(res, club);
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la récupération de votre club');
  }
};

export const proposeUpdate = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const isAdmin = req.user!.role === 'admin';
    const clubId = String(req.params.id);

    if (!isAdmin) {
      const userClub = await clubsService.findClubForUser(userId);
      if (!userClub || String(userClub.id) !== clubId) {
        return sendError(res, 403, 'FORBIDDEN', "Vous n'avez pas l'autorisation de modifier ce club");
      }
    }

    const result = await clubsService.proposeClubUpdate(clubId, userId, req.body, req.file);
    if (!result.ok) {
      return sendError(res, result.status || 400, 'BAD_REQUEST', result.message || 'Action non autorisée');
    }

    if (result.club && req.user) {
      void notifyAdminClubUpdateSubmission({
        clubName: result.club.club,
        presidentName: req.user.username || 'Président de Club',
        presidentEmail: req.user.email || ''
      });
    }

    return sendSuccess(res, result.club, {
      message: "Modifications enregistrées et transmises au bureau ADEI pour validation."
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la soumission des modifications');
  }
};

export const approveUpdate = async (req: Request, res: Response) => {
  try {
    const clubId = String(req.params.id);
    const result = await clubsService.approveClubUpdate(clubId);
    if (!result.ok) {
      return sendError(res, result.status || 400, 'BAD_REQUEST', result.message || 'Erreur');
    }

    if (result.presidentUser && result.club) {
      void notifyPresidentClubUpdateDecision({
        presidentEmail: result.presidentUser.email,
        presidentName: result.presidentUser.username,
        clubName: result.club.club,
        decision: 'approved'
      });
    }

    const currentAdminId = req.user?.id || req.user?.userId;
    await logAction({
      userId: currentAdminId ? Number(currentAdminId) : null,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'admin',
      action: 'CLUB_PROPOSAL_APPROVE',
      resourceType: 'club',
      resourceId: clubId,
      details: {
        clubName: result.club?.club,
        approvedBy: currentAdminId
      },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, result.club, {
      message: 'Modifications validées et publiées sur la fiche officielle du club !'
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la validation des modifications');
  }
};

export const rejectUpdate = async (req: Request, res: Response) => {
  try {
    const clubId = String(req.params.id);
    const { reason } = req.body;
    const result = await clubsService.rejectClubUpdate(clubId);
    if (!result.ok) {
      return sendError(res, result.status || 400, 'BAD_REQUEST', result.message || 'Erreur');
    }

    if (result.presidentUser && result.club) {
      void notifyPresidentClubUpdateDecision({
        presidentEmail: result.presidentUser.email,
        presidentName: result.presidentUser.username,
        clubName: result.club.club,
        decision: 'rejected',
        rejectionReason: reason
      });
    }

    const currentAdminId = req.user?.id || req.user?.userId;
    await logAction({
      userId: currentAdminId ? Number(currentAdminId) : null,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'admin',
      action: 'CLUB_PROPOSAL_REJECT',
      resourceType: 'club',
      resourceId: clubId,
      details: {
        clubName: result.club?.club,
        rejectionReason: reason || 'Non précisé',
        rejectedBy: currentAdminId
      },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, null, {
      message: 'Modifications refusées. Le président a été notifié par email.'
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors du rejet des modifications');
  }
};

export const joinClub = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const clubId = String(req.params.id);
    const { motivation, pole, requestedPosition } = req.body;

    const result = await clubsService.applyToClub(clubId, userId, { motivation, pole, requestedPosition });
    if (!result.ok) {
      return sendError(res, result.status || 400, result.status === 409 ? 'CONFLICT' : 'BAD_REQUEST', result.message || 'Erreur');
    }

    if (result.club?.email) {
      void sendInstitutionalEmail({
        to: result.club.email,
        subject: `[ADEI Clubs] Nouvelle candidature pour ${result.club.club}`,
        title: 'Nouvelle demande d’adhésion reçue',
        bodyContent: `
          <p>L'étudiant(e) <strong>${escapeEmailHtml(req.user?.username || 'Étudiant')}</strong> souhaite rejoindre votre club <strong>${escapeEmailHtml(result.club.club)}</strong>.</p>
          <p>Poste souhaité : <strong>${requestedPosition === 'bureau' ? 'Membre du bureau' : 'Membre'}</strong></p>
          ${pole ? `<p>Pôle visé : <strong>${escapeEmailHtml(pole)}</strong></p>` : ''}
          <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin: 14px 0;">
            <p style="margin: 0; font-size: 13px;">${escapeEmailHtml(motivation)}</p>
          </div>
        `,
        actionButton: { label: 'Gérer les candidatures', url: `${PORTAL_URL}/president/dashboard` }
      });
    }

    return sendSuccess(res, result.application, {
      status: 201,
      message: "Votre candidature a été transmise au président du club !"
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de l'envoi de votre candidature");
  }
};

export const joinClubAsGuest = async (req: Request, res: Response) => {
  try {
    const clubId = String(req.params.id);
    const { website, consent, ...applicationInput } = req.body;
    // Honeypot: bots receive the same generic confirmation without creating a record.
    if (website) {
      return sendSuccess(res, { submitted: true }, { status: 201, message: 'Votre candidature a été transmise au club.' });
    }
    if (consent !== true) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Votre accord est requis pour transmettre la candidature au club.');
    }

    const result = await clubsService.applyToClubAsGuest(clubId, applicationInput);
    if (!result.ok) {
      const status = result.status || 400;
      return sendError(res, status, status === 409 ? 'CONFLICT' : status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST', result.message || 'Erreur');
    }

    const { requestedPosition } = applicationInput;
    if (result.club?.email) {
      void sendInstitutionalEmail({
        to: result.club.email,
        subject: `[ADEI Clubs] Nouvelle candidature externe — ${result.club.club}`,
        title: 'Nouvelle candidature sans compte étudiant',
        bodyContent: `<p>Une nouvelle candidature externe attend votre examen pour le club <strong>${escapeEmailHtml(result.club.club)}</strong>.</p><p>Poste souhaité : <strong>${requestedPosition === 'bureau' ? 'Membre du bureau' : 'Membre'}</strong></p><p>Les coordonnées personnelles et le message sont disponibles uniquement dans l’espace sécurisé de gestion des candidatures.</p>`,
        actionButton: { label: 'Gérer les candidatures', url: `${PORTAL_URL}/president/dashboard` }
      });
    }

    return sendSuccess(res, { submitted: true }, {
      status: 201,
      message: 'Votre candidature a été transmise à la présidence du club, qui pourra vous contacter par téléphone.'
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de l’envoi de votre candidature.');
  }
};

export const getMyApplications = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const data = await clubsService.listMyClubApplications(userId);
    return sendSuccess(res, data);
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la récupération de vos candidatures');
  }
};

export const getApplications = async (req: Request, res: Response) => {
  try {
    const clubId = String(req.params.id);
    const allowed = await canManageClub(req.user, clubId);
    if (!allowed) {
      return sendError(res, 403, 'FORBIDDEN', "Vous n'êtes pas autorisé à consulter les candidatures de ce club");
    }

    const result = await clubsService.listClubApplications(clubId);
    if (!result.ok) {
      return sendError(res, result.status || 404, 'NOT_FOUND', result.message || 'Club non trouvé');
    }

    return sendSuccess(res, result.applications);
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la récupération des candidatures');
  }
};

export const reviewApplication = async (req: Request, res: Response) => {
  try {
    const clubId = String(req.params.id);
    const memberId = String(req.params.memberId);
    const allowed = await canManageClub(req.user, clubId);
    if (!allowed) {
      return sendError(res, 403, 'FORBIDDEN', "Vous n'êtes pas autorisé à gérer les candidatures de ce club");
    }

    const { status, role } = req.body;
    const result = await clubsService.reviewClubApplication(clubId, memberId, { status, role });
    if (!result.ok) {
      return sendError(res, result.status || 400, result.status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST', result.message || 'Erreur');
    }

    const reviewerId = req.user?.id || req.user?.userId;
    await logAction({
      userId: reviewerId ? Number(reviewerId) : null,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'user',
      action: 'CLUB_APPLICATION_REVIEW',
      resourceType: 'club_member',
      resourceId: memberId,
      details: { clubId, decision: status, assignedRole: role || 'member' },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    const applicant = (result.application as unknown as { user?: { username: string; email: string } })?.user;
    if (applicant?.email && result.club) {
      void sendInstitutionalEmail({
        to: applicant.email,
        subject: `[ADEI Clubs] Réponse à votre candidature — ${result.club.club}`,
        title: status === 'active' ? 'Candidature acceptée' : 'Décision sur votre candidature',
        bodyContent: status === 'active'
          ? `<p>Bonjour <strong>${escapeEmailHtml(applicant.username)}</strong>, votre demande d'adhésion au club <strong>${escapeEmailHtml(result.club.club)}</strong> a été acceptée !</p>`
          : `<p>Bonjour <strong>${escapeEmailHtml(applicant.username)}</strong>, votre demande d'adhésion au club <strong>${escapeEmailHtml(result.club.club)}</strong> n'a pas été retenue pour ce mandat.</p>`,
        actionButton: { label: 'Découvrir les clubs', url: `${PORTAL_URL}/clubs` }
      });
    }

    return sendSuccess(res, result.application, {
      message: status === 'active' ? 'Candidat accepté dans le club !' : 'Candidature refusée.'
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors du traitement de la candidature');
  }
};

export const reviewGuestApplication = async (req: Request, res: Response) => {
  try {
    const clubId = String(req.params.id);
    const applicationId = String(req.params.applicationId);
    const allowed = await canManageClub(req.user, clubId);
    if (!allowed) {
      return sendError(res, 403, 'FORBIDDEN', "Vous n'êtes pas autorisé à gérer les candidatures de ce club");
    }

    const { status } = req.body;
    const result = await clubsService.reviewGuestClubApplication(clubId, applicationId, status);
    if (!result.ok) {
      return sendError(res, result.status || 400, result.status === 404 ? 'NOT_FOUND' : 'BAD_REQUEST', result.message || 'Erreur');
    }

    const reviewerId = req.user?.id || req.user?.userId;
    await logAction({
      userId: reviewerId ? Number(reviewerId) : null,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'user',
      action: 'GUEST_CLUB_APPLICATION_REVIEW',
      resourceType: 'guest_club_application',
      resourceId: applicationId,
      details: { clubId, decision: status },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, { reviewed: true }, {
      message: status === 'active'
        ? 'Candidature acceptée. Contactez le candidat par téléphone pour la suite.'
        : 'Candidature refusée.'
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors du traitement de la candidature externe.');
  }
};
