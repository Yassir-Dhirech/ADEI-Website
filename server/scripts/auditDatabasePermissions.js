require('dotenv').config();
const { Client } = require('pg');
const { postgresTls } = require('../config/postgresTls');

async function audit() {
  const testing = process.env.NODE_ENV === 'test';
  const migrations = process.argv.includes('--migrations');
  if (testing && migrations) throw new Error('TEST_MODE');
  const url = testing ? process.env.TEST_DATABASE_URL
    : migrations ? process.env.MIGRATION_DATABASE_URL : process.env.DATABASE_URL;
  if ((testing || migrations) && !url) throw new Error('URL_REQUIRED');
  if (url) {
    const parsed = new URL(url);
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol) ||
        (testing && parsed.pathname !== '/adei_test')) throw new Error('INVALID_URL');
  }
  if (!url && process.env.DB_DIALECT && process.env.DB_DIALECT !== 'postgres') {
    throw new Error('POSTGRES_REQUIRED');
  }
  const tls = postgresTls({
    url,
    host: process.env.DB_HOST || (testing ? 'localhost' : 'postgres'),
    production: process.env.NODE_ENV === 'production'
  });
  const client = new Client({
    ...(tls.url ? { connectionString: tls.url } : {
      host: process.env.DB_HOST || (testing ? 'localhost' : 'postgres'),
      port: Number(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME || (testing ? 'adei_test' : 'adei_pg'),
      user: process.env.DB_USER || 'adei_pg_user',
      password: process.env.DB_PASSWORD
    }),
    ...tls.dialectOptions,
    connectionTimeoutMillis: 10000
  });
  await client.connect();
  try {
    await client.query('BEGIN READ ONLY');
    const role = (await client.query(`
      SELECT current_user AS role, r.rolsuper AS superuser,
        r.rolcreatedb AS create_database, r.rolcreaterole AS create_role,
        r.rolreplication AS replication, r.rolbypassrls AS bypass_rls,
        has_database_privilege(current_user, current_database(), 'CREATE') AS database_create,
        has_schema_privilege(current_user, 'public', 'CREATE') AS public_create
      FROM pg_roles r WHERE r.rolname = current_user
    `)).rows[0];
    const tables = (await client.query(`
      SELECT c.relname AS name,
        pg_has_role(current_user, c.relowner, 'USAGE') AS owner_access,
        has_table_privilege(current_user, c.oid, 'SELECT') AS can_select,
        has_table_privilege(current_user, c.oid, 'INSERT') AS can_insert,
        has_table_privilege(current_user, c.oid, 'UPDATE') AS can_update,
        has_table_privilege(current_user, c.oid, 'DELETE') AS can_delete,
        has_table_privilege(current_user, c.oid, 'TRUNCATE') AS can_truncate
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
      ORDER BY c.relname
    `)).rows;
    const sequences = (await client.query(`
      SELECT c.relname AS name,
        pg_has_role(current_user, c.relowner, 'USAGE') AS owner_access,
        has_sequence_privilege(current_user, c.oid, 'USAGE') AS can_use
      FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'S' ORDER BY c.relname
    `)).rows;
    const memberships = (await client.query(`
      SELECT rolname AS name FROM pg_roles
      WHERE rolname <> current_user AND pg_has_role(current_user, oid, 'MEMBER')
      ORDER BY rolname
    `)).rows;
    await client.query('ROLLBACK');
    console.log(JSON.stringify({ role, memberships, tables, sequences }, null, 2));
  } finally {
    await client.end();
  }
}

audit().catch((error) => {
  // Never print connection strings, passwords or driver error details.
  console.error('Audit impossible. Vérifiez la configuration et les droits de connexion.',
    /^[A-Z0-9_]{2,30}$/.test(error.code || '') ? error.code : '');
  process.exitCode = 1;
});