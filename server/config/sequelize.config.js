require('dotenv').config();
const { postgresTls } = require('./postgresTls');

const dialect = (process.env.DB_DIALECT || 'postgres').toLowerCase();
const migrationUrl = process.env.NODE_ENV === 'test' ? null : process.env.MIGRATION_DATABASE_URL;
if (process.env.NODE_ENV === 'production' && !migrationUrl) {
  throw new Error('MIGRATION_DATABASE_URL est obligatoire pour exécuter des migrations en production. Refus de réutiliser DATABASE_URL.');
}
if (migrationUrl && !['postgres:', 'postgresql:'].includes(new URL(migrationUrl).protocol)) {
  throw new Error('MIGRATION_DATABASE_URL doit cibler PostgreSQL.');
}
const tls = postgresTls({
  url: migrationUrl || process.env.DATABASE_URL,
  host: process.env.DB_HOST || dialect,
  production: process.env.NODE_ENV === 'production'
});
const dbConfig = tls.url
  ? { url: tls.url, dialect: 'postgres', dialectOptions: tls.dialectOptions }
  : {
      dialect,
      host: process.env.DB_HOST || (dialect === 'mysql' ? 'mysql' : 'postgres'),
      port: parseInt(process.env.DB_PORT, 10) || (dialect === 'mysql' ? 3306 : 5432),
      database: process.env.DB_NAME || (dialect === 'mysql' ? 'adei_db' : 'adei_pg'),
      username: process.env.DB_USER || (dialect === 'mysql' ? 'adei_user' : 'adei_pg_user'),
      password: process.env.DB_PASSWORD || '',
      dialectOptions: dialect === 'postgres' ? tls.dialectOptions : {}
    };

const testTls = postgresTls({ url: process.env.TEST_DATABASE_URL, host: process.env.DB_HOST || 'localhost' });
const testDbConfig = testTls.url
  ? { url: testTls.url, dialect: 'postgres', dialectOptions: testTls.dialectOptions }
  : {
      dialect,
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT, 10) || 5432,
      database: process.env.DB_NAME || 'adei_test',
      username: process.env.DB_USER || 'adei_pg_user',
      password: process.env.DB_PASSWORD || '',
      dialectOptions: dialect === 'postgres' ? testTls.dialectOptions : {}
    };

module.exports = { development: dbConfig, test: testDbConfig, production: dbConfig };
