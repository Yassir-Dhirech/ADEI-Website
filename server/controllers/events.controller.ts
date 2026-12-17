import { Request, Response } from 'express';
const logger = require('../utils/logger');
import * as eventsService from '../services/events.service';
import { findClubForUser } from '../services/clubs.service';
import { User, Event, EventOrganizer } from '../models';
import { sendSuccess, sendError } from '../utils/response';
import {
  notifyAdminNewEventSubmission,
  notifyPresidentEventDecision
} from '../services/notification.service';
import { logAction } from '../services/audit.service';
import { decodePrivateEventFileReference, storageService } from '../services/storage.service';

async function isAuthorizedForEvent(userId: number, isAdmin: boolean, event: Event, allowSubmitter = true): Promise<boolean> {
  if (isAdmin) return true;
  if (allowSubmitter && event.submittedBy === userId) return true;

  const userClub = await findClubForUser(userId);
  if (!userClub) return false;

  if (event.clubId === userClub.id) return true;
  const coOrg = await EventOrganizer.findOne({
    where: { eventId: event.id, clubId: userClub.id }
  });
  return coOrg !== null;
}

export const getAll = async (req: Request, res: Response) => {
  const userId = req.user?.id || req.user?.userId;
  const { data, meta } = await eventsService.listEvents(req.query as Record<string, unknown>, userId);
  return sendSuccess(res, data, { meta: { ...meta } });
};

export const getOne = async (req: Request, res: Response) => {
  try {
    const event = await eventsService.getEventById(String(req.params.id));
    if (!event) return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');

    if (event.status !== 'approved') {
      const userId = req.user?.id || req.user?.userId;
      const isAdmin = req.user?.role === 'admin';
      const authorized = userId ? await isAuthorizedForEvent(Number(userId), isAdmin, event) : false;
      if (!authorized) {
        return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');
      }
    }

    const photos = await eventsService.listEventPhotos(event.id);
    const details = event.toJSON() as Record<string, unknown>;
    return sendSuccess(res, { ...(event.status === 'approved' ? eventsService.formatPublicEvent(details) : eventsService.formatEventMedia(details)), photos });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la récupération de l'événement");
  }
};

export const getAttachment = async (req: Request, res: Response) => {
  try {
    const kind = req.params.kind;
    if (kind !== 'image' && kind !== 'document') return sendError(res, 404, 'NOT_FOUND', 'Fichier non trouvé');
    const event = await eventsService.getEventById(String(req.params.id));
    if (!event) return sendError(res, 404, 'NOT_FOUND', 'Fichier non trouvé');
    if (event.status !== 'approved') {
      const userId = req.user?.id || req.user?.userId;
      const allowed = userId ? await isAuthorizedForEvent(Number(userId), req.user?.role === 'admin', event, false) : false;
      if (!allowed) return sendError(res, 404, 'NOT_FOUND', 'Fichier non trouvé');
    }
    const value = kind === 'image' ? event.image : event.document;
    const reference = decodePrivateEventFileReference(value);
    if (!reference) return sendError(res, 404, 'NOT_FOUND', 'Fichier non trouvé');
    const file = await storageService.streamPrivateEventFile(reference);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.setHeader('Content-Disposition', kind === 'image' ? 'inline' : 'attachment');
    file.stream.on('error', () => { if (!res.headersSent) res.status(404).end(); else res.destroy(); });
    file.stream.pipe(res);
  } catch (error) {
    logger.error('[events.controller.getAttachment]', error);
    if (!res.headersSent) return sendError(res, 404, 'NOT_FOUND', 'Fichier non trouvé');
    return res.destroy();
  }
};

export const getMyEvents = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const events = await eventsService.listEventsForUser(userId);
    return sendSuccess(res, events);
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la récupération de vos événements');
  }
};

export const getModerationEvents = async (_req: Request, res: Response) => {
  try {
    const events = await eventsService.listModerationEvents();
    return sendSuccess(res, events.map((event) => eventsService.formatEventMedia(event.toJSON() as Record<string, unknown>)));
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la récupération des événements à modérer');
  }
};

export const toggleRegistration = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const eventId = String(req.params.id);
    const result = await eventsService.toggleEventRegistration(eventId, userId);
    if (!result.ok) {
      return sendError(res, result.status || 400, 'BAD_REQUEST', result.message || "Erreur lors de l'inscription");
    }
    return sendSuccess(res, { registered: result.registered, count: result.count }, {
      message: result.registered
        ? 'Votre inscription a bien été confirmée !'
        : 'Votre désinscription a bien été prise en compte.'
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de l'enregistrement de l'inscription");
  }
};

export const getRegistrations = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const isAdmin = req.user!.role === 'admin';
    const eventId = String(req.params.id);

    const event = await eventsService.getEventById(eventId);
    if (!event) {
      return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');
    }

    const authorized = await isAuthorizedForEvent(userId, isAdmin, event, false);
    if (!authorized) {
      return sendError(res, 403, 'FORBIDDEN', "Vous n'avez pas l'autorisation de consulter la liste des inscrits pour cet événement");
    }

    const attendees = await eventsService.getEventRegistrations(eventId);

    // Traçabilité obligatoire Loi 09-08 : consigner l'accès et l'export de la liste des inscrits
    await logAction({
      userId: userId ? Number(userId) : null,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || (isAdmin ? 'admin' : 'president'),
      action: 'ROSTER_EXPORT',
      resourceType: 'event_roster',
      resourceId: event.id,
      details: {
        eventTitle: event.title,
        exportedCount: attendees.length,
        note: 'Extraction et consultation de la liste d émargement'
      },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null,
      strict: true
    });

    return sendSuccess(res, attendees);
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la récupération des inscrits");
  }
};

export const registerGuest = async (req: Request, res: Response) => {
  try {
    const eventId = String(req.params.id);
    const { guestName, guestEmail, guestPhone, guestFiliere } = req.body;

    const result = await eventsService.registerGuestForEvent(eventId, {
      guestName,
      guestEmail,
      guestPhone,
      guestFiliere
    });

    if (!result.ok) {
      return sendError(res, result.status || 400, 'BAD_REQUEST', result.message || "Erreur lors de l'inscription");
    }

    return sendSuccess(res, { count: result.count }, {
      status: 201,
      message: 'Votre inscription a bien été enregistrée !'
    });
  } catch (error) {
    logger.error('[events.controller.registerGuest error]', error);
    return sendError(res, 500, 'SERVER_ERROR', 'Impossible d’enregistrer votre inscription. Veuillez réessayer.');
  }
};

export const create = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const isAdmin = req.user!.role === 'admin';
    const body = { ...req.body };

    let userClub = null;

    if (!isAdmin) {
      const user = await User.findByPk(userId);
      userClub = await findClubForUser(userId);

      const isPresident = Boolean(user && user.status === 'active' && (user.is_president || userClub !== null));
      if (!isPresident) {
        return sendError(res, 403, 'FORBIDDEN', 'Seuls les présidents de club ou les administrateurs peuvent proposer des événements');
      }

      // Règle d'or : statut forcé à pending pour validation ADEI
      body.status = 'pending';
      body.submittedBy = userId;
      if (userClub) {
        body.clubId = userClub.id;
        if (!body.organizer) body.organizer = userClub.club;
      } else {
        // Empêcher un président sans club rattaché de s'approprier le clubId d'un autre club
        body.clubId = null;
      }
    } else {
      if (!body.status) body.status = 'approved';
    }

    const event = await eventsService.createEvent(body, req.files);

    if (!isAdmin && event) {
      const clubTitle = userClub?.club || event.organizer || 'Club Étudiant';
      void notifyAdminNewEventSubmission({
        eventTitle: event.title,
        eventDate: event.date,
        clubName: clubTitle,
        presidentName: req.user!.username || 'Président de Club',
        presidentEmail: req.user!.email || ''
      });
    }

    return sendSuccess(res, eventsService.formatEventMedia(event.toJSON() as Record<string, unknown>), {
      status: 201,
      message: isAdmin
        ? 'Événement créé et publié avec succès !'
        : "Événement soumis avec succès. Il a été transmis au bureau de l'ADEI pour validation."
    });
  } catch (error) {
    logger.error('[events.controller.create error]', error);
    return sendError(res, 500, 'SERVER_ERROR', 'Impossible de créer l’événement. Veuillez réessayer.');
  }
};

export const update = async (req: Request, res: Response) => {
  try {
    const userId = req.user!.id || req.user!.userId!;
    const isAdmin = req.user!.role === 'admin';
    const eventId = String(req.params.id);
    const body = { ...req.body };

    const existing = await eventsService.getEventById(eventId);
    if (!existing) return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');

    if (!isAdmin) {
      if (existing.submittedBy !== userId) {
        return sendError(res, 403, 'FORBIDDEN', "Vous n'avez pas l'autorisation de modifier cet événement");
      }
      // Règle de gouvernance : toute modification repasse en pending pour ré-approbation ADEI
      body.status = 'pending';
    }

    const event = await eventsService.updateEvent(eventId, body, req.files);
    if (!event) return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');

    if (!isAdmin) {
      void notifyAdminNewEventSubmission({
        eventTitle: event.title,
        eventDate: event.date,
        clubName: event.organizer || 'Club',
        presidentName: req.user!.username || 'Président',
        presidentEmail: req.user!.email || ''
      });
    }

    return sendSuccess(res, event ? eventsService.formatEventMedia(event.toJSON() as Record<string, unknown>) : null, {
      message: isAdmin
        ? 'Événement modifié avec succès'
        : "Modifications enregistrées. L'événement est en attente de re-validation par l'ADEI."
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la mise à jour de l'événement");
  }
};

export const updateStatus = async (req: Request, res: Response) => {
  try {
    const eventId = String(req.params.id);
    const { status, rejectionReason } = req.body;
    if (!status || !['approved', 'rejected', 'pending'].includes(status)) {
      return sendError(res, 400, 'BAD_REQUEST', 'Statut invalide (approved, rejected ou pending)');
    }

    const adminId = req.user!.id || req.user!.userId!;
    const result = await eventsService.updateEventStatus(eventId, status, adminId, rejectionReason);
    if (!result.ok) {
      return sendError(res, result.status || 400, 'BAD_REQUEST', result.message || 'Erreur');
    }

    if (result.submitterUser && result.event && (status === 'approved' || status === 'rejected')) {
      void notifyPresidentEventDecision({
        presidentEmail: result.submitterUser.email,
        presidentName: result.submitterUser.username,
        eventTitle: result.event.title,
        decision: status,
        rejectionReason
      });
    }

    await logAction({
      userId: Number(adminId),
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'admin',
      action: status === 'approved' ? 'EVENT_APPROVE' : (status === 'rejected' ? 'EVENT_REJECT' : 'EVENT_STATUS_UPDATE'),
      resourceType: 'event',
      resourceId: eventId,
      details: {
        eventTitle: result.event?.title,
        newStatus: status,
        rejectionReason: rejectionReason || null
      },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, result.event ? eventsService.formatEventMedia(result.event.toJSON() as Record<string, unknown>) : null, {
      message: status === 'approved'
        ? 'Événement approuvé et publié en ligne avec succès !'
        : 'Événement refusé. Le président a été notifié par email.'
    });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la mise à jour du statut de l'événement");
  }
};

export const remove = async (req: Request, res: Response) => {
  try {
    const eventId = String(req.params.id);
    const existing = await eventsService.getEventById(eventId);
    const ok = await eventsService.deleteEvent(eventId);
    if (!ok) return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');

    const adminId = req.user?.id || req.user?.userId;
    await logAction({
      userId: adminId ? Number(adminId) : null,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'admin',
      action: 'EVENT_DELETE',
      resourceType: 'event',
      resourceId: eventId,
      details: {
        eventTitle: existing?.title || `Événement #${eventId}`
      },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, null, { message: 'Événement supprimé' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la suppression de l'événement");
  }
};

export const reorder = async (req: Request, res: Response) => {
  try {
    const result = await eventsService.reorderEvent(String(req.params.id), String(req.body?.direction || ''));
    if (result.notFound) return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');
    const message = result.unchanged ? 'Aucun changement nécessaire' : 'Ordre modifié avec succès';
    return sendSuccess(res, null, { message });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la modification de l'ordre");
  }
};

export const getPhotos = async (req: Request, res: Response) => {
  try {
    const eventId = String(req.params.id);
    const event = await eventsService.getEventById(eventId);
    if (!event) return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');

    if (event.status !== 'approved') {
      const userId = req.user?.id || req.user?.userId;
      const isAdmin = req.user?.role === 'admin';
      const authorized = userId ? await isAuthorizedForEvent(Number(userId), isAdmin, event) : false;
      if (!authorized) {
        return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');
      }
    }

    const photos = await eventsService.listEventPhotos(event.id);
    return sendSuccess(res, photos);
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de la récupération de la galerie photo");
  }
};

export const uploadPhotos = async (req: Request, res: Response) => {
  try {
    const userId = Number(req.user!.id || req.user!.userId!);
    const isAdmin = req.user!.role === 'admin';
    const eventId = String(req.params.id);

    const event = await eventsService.getEventById(eventId);
    if (!event) return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');

    const authorized = await isAuthorizedForEvent(userId, isAdmin, event);
    if (!authorized) {
      return sendError(res, 403, 'FORBIDDEN', "Vous n'avez pas l'autorisation d'ajouter des photos à cet événement");
    }

    const files = Array.isArray(req.files) ? req.files : [];
    const imageFiles = files.filter((f) => f.mimetype.startsWith('image/'));
    if (imageFiles.length === 0) {
      return sendError(res, 400, 'BAD_REQUEST', 'Veuillez sélectionner au moins une image valide (JPG, PNG, WebP).');
    }

    const caption = typeof req.body?.caption === 'string' ? req.body.caption : undefined;
    const created = await eventsService.addEventPhotos(event.id, userId, imageFiles, caption);

    await logAction({
      userId,
      actorEmail: req.user?.email || null,
      actorRole: req.user?.role || 'user',
      action: 'EVENT_PHOTOS_UPLOAD',
      resourceType: 'event',
      resourceId: event.id,
      details: { count: created.length, eventTitle: event.title },
      ipAddress: req.ip || null,
      userAgent: req.headers['user-agent'] || null
    });

    return sendSuccess(res, created, {
      status: 201,
      message: `${created.length} photo(s) ajoutée(s) à la galerie !`
    });
  } catch (err) {
    logger.error('[events.controller.uploadPhotos]', err);
    return sendError(res, 500, 'SERVER_ERROR', "Erreur lors de l'ajout des photos à la galerie");
  }
};

export const deletePhoto = async (req: Request, res: Response) => {
  try {
    const userId = Number(req.user!.id || req.user!.userId!);
    const isAdmin = req.user!.role === 'admin';
    const eventId = String(req.params.id);
    const photoId = String(req.params.photoId);

    const event = await eventsService.getEventById(eventId);
    if (!event) return sendError(res, 404, 'NOT_FOUND', 'Événement non trouvé');

    const authorized = await isAuthorizedForEvent(userId, isAdmin, event);
    if (!authorized) {
      return sendError(res, 403, 'FORBIDDEN', "Vous n'avez pas l'autorisation de supprimer des photos de cet événement");
    }

    const deleted = await eventsService.deleteEventPhoto(event.id, photoId);
    if (!deleted) return sendError(res, 404, 'NOT_FOUND', 'Photo non trouvée pour cet événement');

    return sendSuccess(res, null, { message: 'Photo supprimée de la galerie' });
  } catch {
    return sendError(res, 500, 'SERVER_ERROR', 'Erreur lors de la suppression de la photo');
  }
};
