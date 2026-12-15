import request from 'supertest';
import app from '../app';
import env from '../config/env';

describe('Protection des requêtes et en-têtes HTTP', () => {
  const allowedOrigin = env.CORS_ORIGINS.find((origin) => !origin.includes('*'))!;

  test('ajoute les en-têtes de sécurité aux réponses', async () => {
    const response = await request(app).get('/').expect(200);
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(response.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(response.headers['permissions-policy']).toContain('camera=()');
  });

  test('refuse une requête navigateur sans en-tête ou depuis une origine étrangère', async () => {
    await request(app).post('/api/unsubscribe').set('Origin', allowedOrigin).expect(403);
    await request(app).post('/api/unsubscribe').set('Origin', 'https://evil.example')
      .set('X-Requested-With', 'ADEI-Web').expect(403);
    await request(app).post('/api/unsubscribe').set('Cookie', 'adei_token=invalid')
      .set('X-Requested-With', 'ADEI-Web').expect(403);
  });

  test('accepte une requête provenant du site avec son en-tête', async () => {
    // Le jeton de désinscription manque, la validation métier répond donc 400.
    await request(app).post('/api/unsubscribe').set('Origin', allowedOrigin)
      .set('X-Requested-With', 'ADEI-Web').expect(400);
    await request(app).post('/api/unsubscribe').set('Referer', `${allowedOrigin}/profile`)
      .set('Cookie', 'adei_token=invalid').set('X-Requested-With', 'ADEI-Web').expect(400);
  });

  test('autorise le précontrôle CORS pour le site configuré', async () => {
    const response = await request(app).options('/api/login').set('Origin', allowedOrigin)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-requested-with').expect(200);
    expect(response.headers['access-control-allow-origin']).toBe(allowedOrigin);
    expect(response.headers['access-control-allow-headers'].toLowerCase()).toContain('x-requested-with');
  });

  test('conserve les appels serveur sans cookie ni origine navigateur', async () => {
    await request(app).post('/api/unsubscribe').send({}).expect(400);
  });
});
