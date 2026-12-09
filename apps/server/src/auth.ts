import type { FastifyReply, FastifyRequest } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { hashToken, newSessionToken, nowISO, sessionExpiryISO } from './security.js';

export interface SessionUser {
  id: number;
  email: string;
  tokenHash: string;
}

export function getBearerToken(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim() || null;
}

export function createSession(db: DatabaseSync, userId: number, device = 'web'): string {
  const token = newSessionToken();
  const now = nowISO();
  db.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at, expires_at, device) VALUES (?, ?, ?, ?, ?)'
  ).run(hashToken(token), userId, now, sessionExpiryISO(), device.slice(0, 80));
  return token;
}

export function findSessionUser(db: DatabaseSync, token: string): SessionUser | null {
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT u.id AS id, u.email AS email
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ?`
    )
    .get(tokenHash, nowISO()) as { id: number; email: string } | undefined;
  if (!row) return null;
  return { id: Number(row.id), email: row.email, tokenHash };
}

export function requireUser(
  db: DatabaseSync,
  request: FastifyRequest,
  reply: FastifyReply
): SessionUser | null {
  const token = getBearerToken(request);
  const user = token ? findSessionUser(db, token) : null;
  if (!user) {
    void reply.code(401).send({ error: 'unauthorized', message: '请先登录' });
    return null;
  }
  return user;
}

export function deleteSessionByToken(db: DatabaseSync, token: string): void {
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
}

export function deleteExpiredSessions(db: DatabaseSync): void {
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowISO());
}

/** Small in-memory limiter for auth endpoints. Enough for a single-process self-host. */
export class RateLimiter {
  private readonly buckets = new Map<string, { count: number; resetAt: number }>();

  allow(key: string, limit = 30, windowMs = 10 * 60 * 1000): boolean {
    const now = Date.now();
    const current = this.buckets.get(key);
    if (!current || current.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    if (current.count >= limit) return false;
    current.count += 1;
    return true;
  }
}
