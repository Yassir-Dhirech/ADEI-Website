const { execFileSync } = require('child_process');
const path = require('path');

function readConfig(overrides) {
  const env = { ...process.env, ...overrides };
  const script = `
    const config = require('./config/sequelize.config');
    const selected = config[process.env.NODE_ENV];
    process.stdout.write(JSON.stringify({
      url: selected.url,
      verified: selected.dialectOptions.ssl?.rejectUnauthorized
    }));
  `;
  return JSON.parse(execFileSync(process.execPath, ['-e', script], {
    cwd: path.resolve(__dirname, '..'), env, encoding: 'utf8'
  }));
}

describe('Accès aux migrations', () => {
  const app = 'postgres://app:secret@db.example.com/app';
  const migration = 'postgres://migrator:secret@db.example.com/app';
  test('utilise le compte de migration lorsqu’il est configuré', () => {
    const config = readConfig({ NODE_ENV: 'production', DATABASE_URL: app, MIGRATION_DATABASE_URL: migration });
    expect(config.url).toBe(migration);
    expect(config.verified).toBe(true);
  });
  test('refuse une migration de production sans compte dédié', () => {
    expect(() => readConfig({ NODE_ENV: 'production', DATABASE_URL: app, MIGRATION_DATABASE_URL: '' })).toThrow();
  });
  test('conserve la configuration existante pendant la transition', () => {
    const config = readConfig({ NODE_ENV: 'development', DATABASE_URL: app, MIGRATION_DATABASE_URL: '' });
    expect(config.url).toBe(app);
  });
  test('les tests utilisent uniquement leur URL dédiée', () => {
    const config = readConfig({
      NODE_ENV: 'test', DATABASE_URL: app, MIGRATION_DATABASE_URL: migration,
      TEST_DATABASE_URL: 'postgres://test@localhost/adei_test'
    });
    expect(config.url).toBe('postgres://test@localhost/adei_test');
  });
});
