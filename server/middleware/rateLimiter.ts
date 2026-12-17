import rateLimit, {
  ClientRateLimitInfo,
  IncrementResponse,
  Options,
  RateLimitRequestHandler,
  Store
} from 'express-rate-limit';
import { QueryTypes } from 'sequelize';
import sequelize from '../config/database';
import env from '../config/env';
const logger = require('../utils/logger');

/**
 * Store PostgreSQL distribué pour express-rate-limit.
 *
 * En environnement Vercel Serverless, la mémoire locale est réinitialisée à chaque
 * cold start et isolée par instance. Ce store persiste les compteurs dans Neon
 * PostgreSQL via un upsert atomique afin de faire respecter les quotas entre instances.
 */
export class PostgresRateLimitStore implements Store {
  readonly prefix: string;
  readonly localKeys = false;
  private windowMs = 60 * 1000;
  private readonly fallback = new Map<string, { totalHits: number; resetTimeMs: number }>();

  constructor(prefix: string) {
    this.prefix = prefix;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  private fullKey(key: string): string {
    return `${this.prefix}${key}`.slice(0, 255);
  }

  private incrementFallback(fullKey: string): IncrementResponse {
    const now = Date.now();
    const existing = this.fallback.get(fullKey);
    if (!existing || existing.resetTimeMs <= now) {
      const resetTimeMs = now + this.windowMs;
      this.fallback.set(fullKey, { totalHits: 1, resetTimeMs });
      return { totalHits: 1, resetTime: new Date(resetTimeMs) };
    }
    existing.totalHits += 1;
    return { totalHits: existing.totalHits, resetTime: new Date(existing.resetTimeMs) };
  }

  async get(key: string): Promise<ClientRateLimitInfo | undefined> {
    const fullKey = this.fullKey(key);
    try {
      if (sequelize.getDialect() !== 'postgres') {
        const entry = this.fallback.get(fullKey);
        if (!entry || entry.resetTimeMs <= Date.now()) return undefined;
        return { totalHits: entry.totalHits, resetTime: new Date(entry.resetTimeMs) };
      }

      const rows = await sequelize.query<{ hits: number | string; resetAt: Date | string }>(
        `SELECT "hits", "resetAt"
         FROM "rate_limits"
         WHERE "key" = :fullKey AND "resetAt" > NOW()`,
        {
          replacements: { fullKey },
          type: QueryTypes.SELECT
        }
      );

      if (!rows.length) return undefined;
      return {
        totalHits: Number(rows[0].hits),
        resetTime: new Date(rows[0].resetAt)
      };
    } catch {
      return undefined;
    }
  }

  async increment(key: string): Promise<IncrementResponse> {
    const fullKey = this.fullKey(key);
    try {
      if (sequelize.getDialect() !== 'postgres') {
        if (env.isProduction) {
          throw new Error('Rate limiting requires the shared PostgreSQL store in production.');
        }
        return this.incrementFallback(fullKey);
      }

      const rows = await sequelize.query<{ hits: number | string; resetAt: Date | string }>(
        `INSERT INTO "rate_limits" ("key", "hits", "resetAt")
         VALUES (:fullKey, 1, NOW() + (:windowMs * INTERVAL '1 millisecond'))
         ON CONFLICT ("key") DO UPDATE SET
           "hits" = CASE
             WHEN "rate_limits"."resetAt" <= NOW() THEN 1
             ELSE "rate_limits"."hits" + 1
           END,
           "resetAt" = CASE
             WHEN "rate_limits"."resetAt" <= NOW() THEN NOW() + (:windowMs * INTERVAL '1 millisecond')
             ELSE "rate_limits"."resetAt"
           END
         RETURNING "hits", "resetAt"`,
        {
          replacements: { fullKey, windowMs: this.windowMs },
          type: QueryTypes.SELECT
        }
      );

      const row = rows[0];
      return {
        totalHits: Number(row.hits),
        resetTime: new Date(row.resetAt)
      };
    } catch (err) {
      logger.warn('[RateLimitStore] PostgreSQL fallback triggered', err);
      if (env.isProduction) {
        throw new Error('Distributed rate-limit storage is unavailable.');
      }
      return this.incrementFallback(fullKey);
    }
  }

  async decrement(key: string): Promise<void> {
    const fullKey = this.fullKey(key);
    try {
      if (sequelize.getDialect() !== 'postgres') {
        const entry = this.fallback.get(fullKey);
        if (entry && entry.totalHits > 0) entry.totalHits -= 1;
        return;
      }

      await sequelize.query(
        `UPDATE "rate_limits"
         SET "hits" = GREATEST("hits" - 1, 0)
         WHERE "key" = :fullKey AND "resetAt" > NOW()`,
        { replacements: { fullKey } }
      );
    } catch {
      // ignore transient decrement error
    }
  }

  async resetKey(key: string): Promise<void> {
    const fullKey = this.fullKey(key);
    this.fallback.delete(fullKey);
    try {
      if (sequelize.getDialect() !== 'postgres') return;
      await sequelize.query(
        `DELETE FROM "rate_limits" WHERE "key" = :fullKey`,
        { replacements: { fullKey } }
      );
    } catch {
      // ignore transient reset error
    }
  }

  async resetAll(): Promise<void> {
    this.fallback.clear();
    try {
      if (sequelize.getDialect() !== 'postgres') return;
      await sequelize.query(
        `DELETE FROM "rate_limits" WHERE "key" LIKE :pattern`,
        { replacements: { pattern: `${this.prefix}%` } }
      );
    } catch {
      // ignore transient resetAll error
    }
  }
}

export interface RateLimiterOptions {
  prefix: string;
  windowMs: number;
  max: number;
  message: string;
}

/**
 * Fabrique de middleware rate-limit uniformisée avec store PostgreSQL partagé.
 */
export function createLimiter({ prefix, windowMs, max, message }: RateLimiterOptions): RateLimitRequestHandler {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: false,
    store: new PostgresRateLimitStore(prefix),
    message: {
      success: false,
      data: null,
      message,
      code: 'RATE_LIMITED',
      error: { code: 'RATE_LIMITED', message }
    }
  });
}
