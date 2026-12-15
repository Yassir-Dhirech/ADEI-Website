import request from 'supertest';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import app from '../app';
import env from '../config/env';
import { User, Otp } from '../models';
import { authenticate } from '../services/auth.service';
import { hashOtp } from '../services/otp.service';
import { resetTestDatabase, sequelize } from './setup';

describe('Révocation des sessions', () => {
  let adminToken: string;
  let passwordHash: string;
  let sequence = 0;

  beforeAll(async () => {
    await resetTestDatabase();
    passwordHash = await bcrypt.hash('StudentPassword123!', 10);
    const login = await authenticate('admin@test.ma', 'AdminTest123!');
    if (!login.success) throw new Error('Connexion admin de test impossible');
    adminToken = login.token;
  });

  afterAll(async () => { await sequelize.close(); });

  async function createStudent() {
    const n = ++sequence;
    const user = await User.create({
      username: `session_student_${n}`, email: `session${n}@example.com`,
      password: passwordHash, role: 'user', status: 'active'
    });
    const login = await authenticate(user.email, 'StudentPassword123!');
    if (!login.success) throw new Error('Connexion étudiant de test impossible');
    return { user, token: login.token };
  }

  test('les droits viennent de la base et une rétrogradation révoque le jeton', async () => {
    const { user, token } = await createStudent();
    const forgedRole = jwt.sign({ id: user.id, type: 'access', sessionVersion: user.sessionVersion, role: 'admin' }, env.JWT_SECRET);
    await request(app).get('/api/users').set('Authorization', `Bearer ${forgedRole}`).expect(403);
    await User.update({ role: 'admin' }, { where: { id: user.id } });
    await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`).expect(401);
    const login = await authenticate(user.email, 'StudentPassword123!');
    if (!login.success) throw new Error('Connexion impossible');
    await user.reload();
    await user.update({ role: 'user' });
    await request(app).get('/api/users').set('Authorization', `Bearer ${login.token}`).expect(401);
  });

  test('un compte refusé puis réactivé ne récupère pas son ancienne session', async () => {
    const { user, token } = await createStudent();
    await user.update({ status: 'rejected' });
    await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`).expect(401);
    await user.update({ status: 'active' });
    await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`).expect(401);
  });

  test('un changement de mot de passe invalide les anciens jetons', async () => {
    const { token } = await createStudent();
    await request(app).post('/api/users/change-password').set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'StudentPassword123!', newPassword: 'NewStudentPassword123!' }).expect(200);
    await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`).expect(401);
  });

  test('une réinitialisation révoque les sessions', async () => {
    const { user, token } = await createStudent();
    await Otp.create({ email: user.email, purpose: 'reset', code: hashOtp('123456'), expires_at: new Date(Date.now() + 60000) });
    await request(app).post('/api/reset-password')
      .send({ email: user.email, otp: '123456', newPassword: 'NewStudentPassword123!' }).expect(200);
    await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`).expect(401);
  });

  test('seul un admin peut révoquer les sessions d’un compte', async () => {
    const { user, token } = await createStudent();
    await request(app).post(`/api/users/${user.id}/revoke-sessions`).set('Authorization', `Bearer ${token}`).expect(403);
    await request(app).post(`/api/users/${user.id}/revoke-sessions`).set('Authorization', `Bearer ${adminToken}`).expect(200);
    await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`).expect(401);
  });

  test('les anciens jetons sans version et les jetons non destinés à l’accès sont refusés', async () => {
    const { user } = await createStudent();
    for (const payload of [{ id: user.id }, { id: user.id, type: 'unsubscribe', sessionVersion: 0 }]) {
      const token = jwt.sign(payload, env.JWT_SECRET);
      await request(app).get('/api/users/me').set('Authorization', `Bearer ${token}`).expect(401);
    }
  });
});
