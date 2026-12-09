import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import {
  createSession,
  deleteExpiredSessions,
  deleteSessionByToken,
  requireUser,
  type RateLimiter
} from '../auth.js';
import {
  hashPassword,
  isValidEmail,
  isValidPassword,
  normalizeEmail,
  nowISO,
  verifyPassword
} from '../security.js';

interface AuthBody {
  email?: unknown;
  password?: unknown;
}

interface UserRow {
  id: number;
  email: string;
  password_hash: string;
}

export function registerAuthRoutes(app: FastifyInstance, db: DatabaseSync, limiter: RateLimiter): void {
  app.post<{ Body: AuthBody }>('/api/register', async (request, reply) => {
    if (!limiter.allow(`register:${request.ip}`)) {
      return reply.code(429).send({ error: 'rate_limited', message: '尝试次数太多，请稍后再试' });
    }

    const email = normalizeEmail(request.body?.email);
    const password = String(request.body?.password ?? '');
    if (!isValidEmail(email)) {
      return reply.code(400).send({ error: 'invalid_email', message: '邮箱格式不对' });
    }
    if (!isValidPassword(password)) {
      return reply.code(400).send({ error: 'weak_password', message: '密码至少 8 位，最多 200 位' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as
      { id: number } | undefined;
    if (existing) {
      return reply.code(409).send({ error: 'email_taken', message: '这个邮箱已经注册过了' });
    }

    const passwordHash = await hashPassword(password);
    const inserted = db
      .prepare('INSERT INTO users (email, password_hash, created_at) VALUES (?, ?, ?)')
      .run(email, passwordHash, nowISO());
    const userId = Number(inserted.lastInsertRowid);
    const token = createSession(db, userId);

    return reply.code(201).send({ token, user: { id: userId, email } });
  });

  app.post<{ Body: AuthBody }>('/api/login', async (request, reply) => {
    if (!limiter.allow(`login:${request.ip}`)) {
      return reply.code(429).send({ error: 'rate_limited', message: '尝试次数太多，请稍后再试' });
    }

    const email = normalizeEmail(request.body?.email);
    const password = String(request.body?.password ?? '');
    const row = db.prepare('SELECT id, email, password_hash FROM users WHERE email = ?').get(email) as
      UserRow | undefined;
    const ok = row ? await verifyPassword(password, row.password_hash) : false;
    if (!row || !ok) {
      return reply.code(401).send({ error: 'invalid_credentials', message: '邮箱或密码不对' });
    }

    deleteExpiredSessions(db);
    const token = createSession(db, Number(row.id));
    return { token, user: { id: Number(row.id), email: row.email } };
  });

  app.post('/api/logout', async (request, reply) => {
    const user = requireUser(db, request, reply);
    if (!user) return;
    const header = request.headers.authorization ?? '';
    const token = header.replace(/^Bearer\s+/i, '').trim();
    if (token) deleteSessionByToken(db, token);
    return reply.code(204).send();
  });

  app.get('/api/me', async (request, reply) => {
    const user = requireUser(db, request, reply);
    if (!user) return;
    return { user: { id: user.id, email: user.email } };
  });
}
