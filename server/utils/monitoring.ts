import env from '../config/env';

interface ParsedSentryDsn {
  endpoint: string;
  key: string;
}

function parseSentryDsn(dsn: string): ParsedSentryDsn | null {
  try {
    const url = new URL(dsn.trim());
    const key = url.username;
    const projectId = url.pathname.replace(/^\/+|\/+$/g, '');
    if (!key || !projectId) return null;
    return {
      endpoint: `${url.protocol}//${url.host}/api/${projectId}/store/?sentry_version=7&sentry_key=${key}`,
      key
    };
  } catch {
    return null;
  }
}

/**
 * Envoie les exceptions serveur critiques vers Sentry (Store API HTTP) sans alourdir
 * le cold start Serverless Vercel. No-op silencieux si SENTRY_DSN n'est pas configuré.
 */
export async function reportServerError(error: Error, context = ''): Promise<void> {
  const rawDsn = process.env.SENTRY_DSN;
  if (!rawDsn || env.isTest) return;

  const parsed = parseSentryDsn(rawDsn);
  if (!parsed) return;

  try {
    const safeName = /^[A-Za-z0-9_]{1,64}$/.test(error.name) ? error.name : 'Error';
    const message = env.isProduction ? 'Unexpected server error' : error.message;
    const payload = {
      level: 'error',
      platform: 'node',
      environment: env.NODE_ENV,
      message: `${context ? `[${context}] ` : ''}${message}`,
      exception: {
        values: [
          {
            type: safeName,
            value: message
          }
        ]
      },
      extra: {
        context,
        ...(env.isProduction ? {} : { stack: error.stack })
      }
    };

    await fetch(parsed.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${parsed.key}, sentry_client=adei-node-lite/1.0`
      },
      body: JSON.stringify(payload)
    });
  } catch {
    // Ne jamais masquer ou bloquer la réponse utilisateur si Sentry est injoignable
  }
}
