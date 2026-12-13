import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import { RateLimiter } from './auth.js';
import { openDatabase } from './db.js';
import type { ServerConfig } from './config.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerDataRoutes } from './routes/data.js';

export const SERVICE_NAME = 'subbook-server';
export const SERVICE_VERSION = '0.1.0';

export async function buildApp(config: ServerConfig): Promise<FastifyInstance> {
  const app = Fastify({ logger: false, bodyLimit: 2 * 1024 * 1024 });
  await app.register(cors, {
    origin: config.corsOrigin,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
  });
  app.addHook('onSend', async (request, reply, payload) => {
    if (request.url.startsWith('/api/')) reply.header('cache-control', 'no-store');
    return payload;
  });
  const limiter = new RateLimiter();

  const db = openDatabase(config.dbPath);
  app.addHook('onClose', async () => {
    db.close();
  });

  app.get('/api/health', async () => {
    const row = db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
    return {
      ok: row?.ok === 1,
      service: SERVICE_NAME,
      version: SERVICE_VERSION,
      storage: 'sqlite',
      time: new Date().toISOString()
    };
  });

  app.get('/api/version', async () => ({
    service: SERVICE_NAME,
    version: SERVICE_VERSION
  }));

  registerAuthRoutes(app, db, limiter);
  registerDataRoutes(app, db);

  return app;
}
