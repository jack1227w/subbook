import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import { openDatabase } from './db.js';
import type { ServerConfig } from './config.js';

export const SERVICE_NAME = 'subbook-server';
export const SERVICE_VERSION = '0.1.0';

export async function buildApp(config: ServerConfig): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  await app.register(cors, { origin: config.corsOrigin });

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

  return app;
}
