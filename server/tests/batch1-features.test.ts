import request from 'supertest';
import app from '../app';
import sequelize from '../config/database';
import { Event, Filiere, News, User } from '../models';
import { buildDigestUnsubscribeToken, verifyDigestUnsubscribeToken } from '../services/notification.service';
import { PostgresRateLimitStore } from '../middleware/rateLimiter';

describe('Batch 1 — Healthcheck, OG Link Previews, Global Search, Cron Security & Unsubscribe', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    delete process.env.CRON_SECRET;
  });

  describe('1. GET /health avec vérification PostgreSQL réelle', () => {
    test('Renvoie 200 quand sequelize.authenticate() réussit', async () => {
      jest.spyOn(sequelize, 'authenticate').mockResolvedValue(undefined);
      const res = await request(app).get('/health');
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.database).toBe('connected');
    });

    test('Renvoie 503 quand la base est inaccessible', async () => {
      jest.spyOn(sequelize, 'authenticate').mockRejectedValue(new Error('DB connection refused'));
      const res = await request(app).get('/health');
      expect(res.statusCode).toBe(503);
      expect(res.body.status).toBe('error');
      expect(res.body.database).toBe('disconnected');
    });
  });

  describe('2. Open Graph Previews (/api/og/events/:id & /api/og/news/:id)', () => {
    test('Génère les balises OG échappées HTML et optimise l’image Cloudinary pour un événement approuvé', async () => {
      jest.spyOn(Event, 'findOne').mockResolvedValue({
        id: 42,
        title: 'Hackathon <script>alert(1)</script> AI',
        description: '48h de code intensif à Fès & prix à gagner.',
        date: '2026-12-15',
        time: '09:00',
        location: 'Amphi A',
        status: 'approved',
        image: 'https://res.cloudinary.com/demo/image/upload/v123/events/poster.jpg'
      } as never);

      const res = await request(app).get('/api/og/events/42');
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toContain('text/html');
      expect(res.text).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
      expect(res.text).not.toContain('<script>alert(1)</script>');
      expect(res.text).toContain('f_auto,q_auto,c_limit,w_1200');
      expect(res.text).toContain('property="og:title"');
    });

    test('Retourne 404 HTML générique si l’événement n’est pas approuvé', async () => {
      jest.spyOn(Event, 'findOne').mockResolvedValue(null);
      const res = await request(app).get('/api/og/events/999');
      expect(res.statusCode).toBe(404);
      expect(res.text).toContain('og:title');
    });

    test('Génère les balises OG pour une actualité publiée', async () => {
      jest.spyOn(News, 'findByPk').mockResolvedValue({
        id: 7,
        title: 'Ouverture des inscriptions PFE',
        content: 'Calendrier officiel de la campagne PFE 2026.',
        image: '/uploads/pfe.png'
      } as never);

      const res = await request(app).get('/api/og/news/7');
      expect(res.statusCode).toBe(200);
      expect(res.text).toContain('Ouverture des inscriptions PFE');
      expect(res.text).toContain('/uploads/pfe.png');
    });
  });

  describe('3. Recherche Globale (/api/search)', () => {
    beforeEach(() => {
      jest.spyOn(PostgresRateLimitStore.prototype, 'increment').mockResolvedValue({
        totalHits: 1,
        resetTime: new Date(Date.now() + 60_000)
      });
    });

    test('Retourne vide sans requêter SQL si q < 2 caractères', async () => {
      const querySpy = jest.spyOn(sequelize, 'query');
      const res = await request(app).get('/api/search?q=a');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toEqual({ news: [], events: [], clubs: [], drives: [] });
      expect(querySpy).not.toHaveBeenCalled();
    });

    test('Recherche dans les actualités, événements approuvés, clubs et drives JSONB', async () => {
      jest.spyOn(sequelize, 'query')
        .mockResolvedValueOnce([{ id: 1, title: 'Conférence CIT', date: '2026-12-01', category: 'tech', organizer: 'CIT', image: null }] as never)
        .mockResolvedValueOnce([{ id: 2, title: 'Atelier React CIT', date: '2026-12-05', time: '14:00', location: 'Salle 2', category: 'Atelier', organizer: 'CIT', image: null }] as never)
        .mockResolvedValueOnce([{ id: 3, club: 'Club Informatique (CIT)', president: 'Amine', image: '', description: 'Club IT' }] as never);

      jest.spyOn(Filiere, 'findAll').mockResolvedValue([
        {
          id: 10,
          name: 'Génie Informatique',
          abbreviation: 'GI',
          drive: null,
          drives: {
            '1A': [
              { label: 'Drive Algorithmique S1', url: 'https://drive.google.com/algo' },
              { label: 'Drive Chimie', url: 'https://drive.google.com/chimie' }
            ]
          }
        }
      ] as never);

      const res = await request(app).get('/api/search?q=Algorithmique');
      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.news).toHaveLength(1);
      expect(res.body.data.events).toHaveLength(1);
      expect(res.body.data.clubs).toHaveLength(1);
      expect(res.body.data.drives).toEqual([
        expect.objectContaining({
          abbreviation: 'GI',
          level: '1A',
          label: 'Drive Algorithmique S1',
          url: 'https://drive.google.com/algo'
        })
      ]);
    });
  });

  describe('4. Protection Cron & Jeton de Désinscription Digest', () => {
    test('Refuse /api/cron/event-reminders si CRON_SECRET absent (503) ou invalide (401)', async () => {
      const cleanupNoCfg = await request(app).post('/api/cron/club-applications/cleanup');
      expect(cleanupNoCfg.statusCode).toBe(503);
      const resNoCfg = await request(app).post('/api/cron/event-reminders');
      expect(resNoCfg.statusCode).toBe(503);

      process.env.CRON_SECRET = 'super_cron_secret_test_key';
      const resBad = await request(app)
        .post('/api/cron/event-reminders')
        .set('Authorization', 'Bearer wrong_secret');
      expect(resBad.statusCode).toBe(401);
    });

    test('Jeton signé de désinscription digest valide et mise à jour utilisateur', async () => {
      const token = buildDigestUnsubscribeToken('Etudiant.Test@ensaf.ma');
      expect(verifyDigestUnsubscribeToken(token)).toBe('etudiant.test@ensaf.ma');
      expect(verifyDigestUnsubscribeToken(`${token}tampered`)).toBeNull();

      const updateSpy = jest.spyOn(User, 'update').mockResolvedValue([1] as never);
      const res = await request(app)
        .post('/api/unsubscribe')
        .send({ token });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe('etudiant.test@ensaf.ma');
      expect(updateSpy).toHaveBeenCalledWith(
        { digestSubscribed: false },
        { where: { email: 'etudiant.test@ensaf.ma' } }
      );
    });
  });
});
