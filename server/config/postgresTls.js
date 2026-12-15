/** Shared by Sequelize at runtime and by sequelize-cli. */
function postgresTls({ url, host, production = false, env = process.env }) {
  let connectionUrl = url || null;
  let hostname = host || '';
  let requestedTls = false;
  if (connectionUrl) {
    const parsed = new URL(connectionUrl);
    hostname = parsed.searchParams.get('host') || parsed.hostname;
    requestedTls = ['require', 'prefer', 'verify-ca', 'verify-full'].includes((parsed.searchParams.get('sslmode') || '').toLowerCase()) || ['true', '1'].includes(parsed.searchParams.get('ssl') || '');
    // pg and Sequelize can otherwise override the explicit TLS options below.
    for (const key of [...parsed.searchParams.keys()]) {
      if (/^ssl/i.test(key) || key.toLowerCase() === 'uselibpqcompat') {
        parsed.searchParams.delete(key);
      }
    }
    connectionUrl = parsed.toString();
  }
  const local = ['localhost', '127.0.0.1', '[::1]', '::1', 'postgres'].includes(hostname.toLowerCase());
  const enabled = env.DB_SSL === 'true' || requestedTls || (!local && (Boolean(url) || production));
  if (!enabled) return { url: connectionUrl, dialectOptions: {} };

  const ca = env.DB_SSL_CA ? env.DB_SSL_CA.replace(/\\n/g, '\n') : undefined;
  return {
    url: connectionUrl,
    dialectOptions: { ssl: { require: true, rejectUnauthorized: true, ...(ca ? { ca } : {}) } }
  };
}

module.exports = { postgresTls };