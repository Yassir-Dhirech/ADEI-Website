import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../app';
import env from '../config/env';
import {
  AuditLog,
  Club,
  ClubMember,
  DriveLinkReport,
  Event,
  EventOrganizer,
  EventPhoto,
  Feedback,
  Filiere,
  User
} from '../models';
import { PostgresRateLimitStore } from '../middleware/rateLimiter';
import * as sessionService from '../services/session.service';

const secret = env.JWT_SECRET || 'test_secret_for_jwt_signing_min_32_characters';

function signUser(payload: { id: number; username: string; email: string; role: 'user' | 'admin' }) {
  return jwt.sign({ ...payload, type: 'access', sessionVersion: 0 }, secret, { expiresIn: '1h' });
}

describe('Batch 2 — Feedback Lifecycle, Club Recruitment, Drive Reports & Event Photo Gallery', () => {
  const adminToken = signUser({ id: 1, username: 'admin_adei', email: 'admin@adei.ma', role: 'admin' });
  const studentToken = signUser({ id: 2, username: 'amina_etud', email: 'amina@usmba.ac.ma', role: 'user' });
  const outsiderToken = signUser({ id: 3, username: 'autre_etud', email: 'autre@usmba.ac.ma', role: 'user' });

  beforeEach(() => {
    jest.spyOn(sessionService, 'getActiveSessionUser').mockImplementation(async (id, sessionVersion) => {
      const users = {
        1: { id: 1, username: 'admin_adei', email: 'admin@adei.ma', role: 'admin' as const },
        2: { id: 2, username: 'amina_etud', email: 'amina@usmba.ac.ma', role: 'user' as const, is_president: true },
        3: { id: 3, username: 'autre_etud', email: 'autre@usmba.ac.ma', role: 'user' as const }
      };
      return sessionVersion === 0 ? users[id as keyof typeof users] || null : null;
    });
    jest.spyOn(PostgresRateLimitStore.prototype, 'increment').mockResolvedValue({
      totalHits: 1,
      resetTime: new Date(Date.now() + 60_000)
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('1. Feedback Statuts ("Vous avez demandé, nous l avons fait")', () => {
    test('Un étudiant non-admin reçoit 403 sur PATCH /api/feedbacks/:id/status', async () => {
      const res = await request(app)
        .patch('/api/feedbacks/5/status')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ status: 'answered', adminResponse: 'Fait !' });

      expect(res.statusCode).toBe(403);
    });

    test('Zod rejette un statut inconnu en 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .patch('/api/feedbacks/5/status')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'unknown_state' });

      expect(res.statusCode).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('Admin met à jour le statut answered + réponse et consigne l audit', async () => {
      const updateMock = jest.fn().mockResolvedValue(undefined);
      const fakeFeedback = {
        id: 5,
        status: 'received',
        isPublished: false,
        answeredAt: null,
        update: updateMock
      };
      jest.spyOn(Feedback, 'findByPk').mockResolvedValue(fakeFeedback as never);
      const auditSpy = jest.spyOn(AuditLog, 'create').mockResolvedValue({} as never);
      jest.spyOn(User, 'findByPk').mockResolvedValue({ email: 'admin@adei.ma', role: 'admin' } as never);

      const res = await request(app)
        .patch('/api/feedbacks/5/status')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          status: 'answered',
          adminResponse: 'Prises installées en salle B4.',
          isPublished: true
        });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(updateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'answered',
          adminResponse: 'Prises installées en salle B4.',
          isPublished: true
        })
      );
      expect(auditSpy).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'FEEDBACK_STATUS_UPDATE', resourceId: '5' })
      );
    });

    test('GET /api/feedbacks/achievements renvoie la liste publique des réalisations', async () => {
      jest.spyOn(Feedback, 'findAll').mockResolvedValue([
        {
          id: 5,
          name: 'Amina',
          type: 'recommandation',
          message: 'Ajouter plus de prises',
          status: 'answered',
          adminResponse: 'Installées en salle B4.'
        }
      ] as never);

      const res = await request(app).get('/api/feedbacks/achievements');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
    });
  });

  describe('2. Recrutement des Clubs (/api/clubs/:id/join & applications)', () => {
    test('Rejette une candidature avec motivation trop courte (< 10 caractères)', async () => {
      const res = await request(app)
        .post('/api/clubs/10/join')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ motivation: 'Salut' });

      expect(res.statusCode).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    test('Un étudiant actif peut postuler à un club (201)', async () => {
      jest.spyOn(Club, 'findByPk').mockResolvedValue({ id: 10, club: 'CIT', email: '' } as never);
      jest.spyOn(User, 'findByPk').mockResolvedValue({ id: 2, status: 'active' } as never);
      jest.spyOn(ClubMember, 'findOne').mockResolvedValue(null);
      jest.spyOn(ClubMember, 'create').mockResolvedValue({
        id: 99,
        userId: 2,
        clubId: 10,
        status: 'pending',
        motivation: 'Passionné par le développement web et IA.'
      } as never);

      const res = await request(app)
        .post('/api/clubs/10/join')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ motivation: 'Passionné par le développement web et IA.', pole: 'Technique' });

      expect(res.statusCode).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('pending');
    });

    test('Un étudiant non-président reçoit 403 sur GET /api/clubs/10/applications', async () => {
      jest.spyOn(ClubMember, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .get('/api/clubs/10/applications')
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(res.statusCode).toBe(403);
    });

    test('Le président du club accepte une candidature (200) et incrémente le compteur membres', async () => {
      const appUpdateMock = jest.fn().mockResolvedValue(undefined);
      const incrementMock = jest.fn().mockResolvedValue(undefined);

      jest.spyOn(ClubMember, 'findOne')
        .mockResolvedValueOnce({ id: 1, userId: 2, clubId: 10, role: 'president', status: 'active' } as never) // canManageClub
        .mockResolvedValueOnce({
          id: 99,
          clubId: 10,
          role: 'member',
          status: 'pending',
          update: appUpdateMock,
          user: { id: 3, username: 'Candidat', email: 'c@ensaf.ma' }
        } as never);

      jest.spyOn(Club, 'findByPk').mockResolvedValue({ id: 10, club: 'CIT', increment: incrementMock } as never);
      jest.spyOn(AuditLog, 'create').mockResolvedValue({} as never);
      jest.spyOn(User, 'findByPk').mockResolvedValue({ email: 'pres@ensaf.ma', role: 'user' } as never);

      const res = await request(app)
        .patch('/api/clubs/10/applications/99')
        .set('Authorization', `Bearer ${studentToken}`)
        .send({ status: 'active', role: 'member' });

      expect(res.statusCode).toBe(200);
      expect(appUpdateMock).toHaveBeenCalledWith({ status: 'active', role: 'member' });
      expect(incrementMock).toHaveBeenCalled();
    });
  });

  describe('3. Signalement de liens Drive cassés (/api/filieres/:id/report-drive)', () => {
    test('Valide l URL du signalement et déduplique les signalements déjà ouverts', async () => {
      const badRes = await request(app)
        .post('/api/filieres/4/report-drive')
        .send({ level: '1A', label: 'Drive S1', url: 'not-a-valid-url' });
      expect(badRes.statusCode).toBe(400);

      jest.spyOn(Filiere, 'findByPk').mockResolvedValue({ id: 4, name: 'Génie Informatique', abbreviation: 'GI' } as never);
      jest.spyOn(DriveLinkReport, 'findOne').mockResolvedValueOnce(null);
      jest.spyOn(DriveLinkReport, 'create').mockResolvedValue({
        id: 12,
        filiereId: 4,
        level: '1A',
        label: 'Drive S1',
        url: 'https://drive.google.com/dead',
        status: 'open'
      } as never);

      const res1 = await request(app)
        .post('/api/filieres/4/report-drive')
        .send({
          level: '1A',
          label: 'Drive S1',
          url: 'https://drive.google.com/dead',
          semester: 'S1',
          module: 'Algorithmique',
          reason: 'Erreur 404 Google Drive'
        });

      expect(res1.statusCode).toBe(201);
      expect(res1.body.success).toBe(true);

      // 2ème signalement identique sur un ticket déjà ouvert -> dédupliqué en 200
      jest.spyOn(DriveLinkReport, 'findOne').mockResolvedValueOnce({
        id: 12,
        status: 'open',
        reason: 'Erreur 404 Google Drive',
        update: jest.fn()
      } as never);

      const res2 = await request(app)
        .post('/api/filieres/4/report-drive')
        .send({ level: '1A', label: 'Drive S1', url: 'https://drive.google.com/dead' });

      expect(res2.statusCode).toBe(200);
    });

    test('Seul un admin peut lister et résoudre les signalements Drive', async () => {
      const forbiddenRes = await request(app)
        .get('/api/filieres/reports')
        .set('Authorization', `Bearer ${studentToken}`);
      expect(forbiddenRes.statusCode).toBe(403);
    });
  });

  describe('4. Détail Événement & Galerie Photo (/api/events/:id/photos)', () => {
    test('Masque un événement pending sur GET /api/events/:id et GET /api/events/:id/photos (404)', async () => {
      jest.spyOn(Event, 'findByPk').mockResolvedValue({
        id: 50,
        status: 'pending',
        submittedBy: 99,
        clubId: 10
      } as never);

      const detailRes = await request(app).get('/api/events/50');
      expect(detailRes.statusCode).toBe(404);

      const photosRes = await request(app).get('/api/events/50/photos');
      expect(photosRes.statusCode).toBe(404);
    });

    test('Retourne la galerie publique d un événement approuvé (200)', async () => {
      jest.spyOn(Event, 'findByPk').mockResolvedValue({ id: 51, status: 'approved' } as never);
      jest.spyOn(EventPhoto, 'findAll').mockResolvedValue([
        { id: 1, eventId: 51, imageUrl: 'https://res.cloudinary.com/demo/image/upload/p1.jpg', caption: 'Cérémonie' }
      ] as never);

      const res = await request(app).get('/api/events/51/photos');
      expect(res.statusCode).toBe(200);
      expect(res.body.data).toHaveLength(1);
    });

    test('Bloque en 403 la suppression de photo par un étudiant tiers non organisateur', async () => {
      jest.spyOn(Event, 'findByPk').mockResolvedValue({
        id: 51,
        status: 'approved',
        submittedBy: 99,
        clubId: 10
      } as never);
      jest.spyOn(User, 'findByPk').mockResolvedValue({ id: 3, status: 'active', is_president: false } as never);
      jest.spyOn(ClubMember, 'findOne').mockResolvedValue(null);
      jest.spyOn(EventOrganizer, 'findOne').mockResolvedValue(null);

      const delRes = await request(app)
        .delete('/api/events/51/photos/7')
        .set('Authorization', `Bearer ${outsiderToken}`);

      expect(delRes.statusCode).toBe(403);
    });
  });
});
