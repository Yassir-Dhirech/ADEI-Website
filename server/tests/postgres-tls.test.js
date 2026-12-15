const { postgresTls } = require('../config/postgresTls');

describe('TLS PostgreSQL', () => {
  test('vérifie les certificats distants et neutralise les options de contournement', () => {
    const result = postgresTls({
      url: 'postgres://user:pass@db.example.com/app?sslmode=no-verify&uselibpqcompat=true&application_name=adei',
      env: {}
    });
    expect(result.dialectOptions.ssl).toEqual({ require: true, rejectUnauthorized: true });
    const url = new URL(result.url);
    expect(url.searchParams.has('sslmode')).toBe(false);
    expect(url.searchParams.has('uselibpqcompat')).toBe(false);
    expect(url.searchParams.get('application_name')).toBe('adei');
  });

  test('autorise PostgreSQL local sans TLS et permet de forcer TLS', () => {
    const url = 'postgres://user:pass@localhost/app';
    expect(postgresTls({ url, env: {} }).dialectOptions).toEqual({});
    expect(postgresTls({ url, env: { DB_SSL: 'true' } }).dialectOptions.ssl.rejectUnauthorized).toBe(true);
    expect(postgresTls({ url: url + '?sslmode=require', env: {} }).dialectOptions.ssl.rejectUnauthorized).toBe(true);
  });

  test('charge une autorité de certification personnalisée', () => {
    const result = postgresTls({ host: 'db.example.com', production: true, env: { DB_SSL_CA: 'line1\\nline2' } });
    expect(result.dialectOptions.ssl.ca).toBe('line1\nline2');
  });
});