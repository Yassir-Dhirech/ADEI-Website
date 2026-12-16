import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app';
import { User, Club, ClubMember, Event, EventRegistration } from '../models';
import { authenticate } from '../services/auth.service';
import { getCurrentAcademicYear } from '../services/permissions.service';
import { storageService } from '../services/storage.service';
import { Readable } from 'stream';
import { resetTestDatabase, sequelize } from './setup';

describe('Séparation des données publiques et privées', () => {
  let admin: string;
  let president: string;
  let student: string;
  let presidentUser: User;
  let club: Club;
  let event: Event;
  let studentId: number;

  async function login(email: string, password: string) {
    const result = await authenticate(email, password);
    if (!result.success) throw new Error('Connexion de test impossible');
    return result.token;
  }

  beforeAll(async () => {
    await resetTestDatabase();
    const password = await bcrypt.hash('StudentPassword123!', 10);
    presidentUser = await User.create({
      username: 'president_test', email: 'president@example.com', password, is_president: true
    });
    const applicant = await User.create({ username: 'student_test', email: 'student@example.com', password, phone: '0612345678' });
    studentId = applicant.id;
    club = await Club.create({
      club: 'Club Test', president: 'president_test', email: 'president@example.com', tel: '0600000000',
      annees_etude: 'Test', pendingUpdates: { description: 'Brouillon privé' }
    });
    await ClubMember.create({ userId: presidentUser.id, clubId: club.id, role: 'president', status: 'active', academicYear: getCurrentAcademicYear() });
    await ClubMember.create({ userId: applicant.id, clubId: club.id, role: 'member', status: 'pending', academicYear: getCurrentAcademicYear(), motivation: 'Motivation privée' });
    event = await Event.create({
      title: 'Événement test', description: 'Description', date: '2026-12-20', time: '10:00',
      location: 'Salle', status: 'approved', clubId: club.id, submittedBy: presidentUser.id,
      rejectionReason: 'Note interne'
    });
    await EventRegistration.create({ eventId: event.id, userId: applicant.id });
    await EventRegistration.create({ eventId: event.id, guestName: 'Invité', guestEmail: 'guest@example.com', guestPhone: '0699999999' });
    admin = await login('admin@test.ma', 'AdminTest123!');
    president = await login('president@example.com', 'StudentPassword123!');
    student = await login('student@example.com', 'StudentPassword123!');
  });

  afterAll(async () => { await sequelize.close(); });

  test('les contacts du président restent publics et les modifications restent privées', async () => {
    for (const token of [undefined, student, president]) {
      const req = request(app).get('/api/clubs');
      if (token) req.set('Authorization', `Bearer ${token}`);
      const response = await req.expect(200);
      const item = response.body.data.find((c: { id: number }) => c.id === club.id);
      expect(item.email).toBe('president@example.com');
      expect(item.tel).toBe('0600000000');
      expect(item).not.toHaveProperty('pendingUpdates');
      expect(item).not.toHaveProperty('presidentUser');
    }
    const response = await request(app).get('/api/clubs').set('Authorization', `Bearer ${admin}`).expect(200);
    expect(response.headers['cache-control']).toContain('no-store');
    expect(response.body.data.find((c: { id: number }) => c.id === club.id).pendingUpdates.description).toBe('Brouillon privé');
    await request(app).get('/api/clubs/my-club').set('Authorization', `Bearer ${president}`).expect(200);
  });

  test('les candidatures sont réservées aux responsables autorisés et à l’administrateur', async () => {
    const url = `/api/clubs/${club.id}/applications`;
    await request(app).get(url).expect(401);
    await request(app).get(url).set('Authorization', `Bearer ${student}`).expect(403);
    const response = await request(app).get(url).set('Authorization', `Bearer ${president}`).expect(200);
    expect(response.body.data.some((a: { userId: number }) => a.userId === studentId)).toBe(true);
    await request(app).get(url).set('Authorization', `Bearer ${admin}`).expect(200);
  });

  test('les listes et détails publics des événements ne révèlent aucun inscrit', async () => {
    const list = await request(app).get('/api/events').expect(200);
    const item = list.body.data.find((e: { id: number }) => e.id === event.id);
    expect(item.registrationsCount).toBe(2);
    expect(item).not.toHaveProperty('registrations');
    expect(item).not.toHaveProperty('submittedBy');
    const detail = await request(app).get(`/api/events/${event.id}`).expect(200);
    expect(detail.body.data).not.toHaveProperty('rejectionReason');
    expect(detail.body.data).not.toHaveProperty('submitter');
    await request(app).get(`/api/events/${event.id}/registrations`).set('Authorization', `Bearer ${student}`).expect(403);
    await request(app).get(`/api/events/${event.id}/registrations`).set('Authorization', `Bearer ${president}`).expect(200);
    const mine = await request(app).get('/api/events/my-events').set('Authorization', `Bearer ${president}`).expect(200);
    expect(mine.body.data[0]).not.toHaveProperty('registrations');
  });

  test('les pièces jointes privées ne sont visibles que par les responsables avant approbation', async () => {
    const reference = `adei-private:v1:${Buffer.from(JSON.stringify({
      provider: 'local', filename: 'private-test.jpg', contentType: 'image/jpeg'
    })).toString('base64url')}`;
    await event.update({ status: 'pending', image: reference });
    const streamSpy = jest.spyOn(storageService, 'streamPrivateEventFile').mockResolvedValue({
      stream: Readable.from([Buffer.from('test-image')]),
      contentType: 'image/jpeg'
    });

    try {
      const url = `/api/events/${event.id}/attachments/image`;
      await request(app).get(url).expect(404);
      await request(app).get(url).set('Authorization', `Bearer ${student}`).expect(404);
      await request(app).get(url).set('Authorization', `Bearer ${admin}`).expect(200);
      const presidentResponse = await request(app).get(url).set('Authorization', `Bearer ${president}`).expect(200);
      expect(presidentResponse.headers['x-content-type-options']).toBe('nosniff');
      expect(presidentResponse.headers['cache-control']).toContain('no-store');

      await event.update({ status: 'approved' });
      await request(app).get(url).expect(200);
    } finally {
      streamSpy.mockRestore();
    }
  });

  test('un étudiant accède uniquement à son profil', async () => {
    const response = await request(app).get('/api/users/me').set('Authorization', `Bearer ${student}`).expect(200);
    expect(response.body.data.id).toBe(studentId);
    expect(response.body.data).not.toHaveProperty('password');
    await request(app).get('/api/users').set('Authorization', `Bearer ${student}`).expect(403);
  });
});
