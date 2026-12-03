import path from 'node:path';

export interface ServerConfig {
  host: string;
  port: number;
  dbPath: string;
  corsOrigin: boolean | string;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsedPort = Number(env.SUBBOOK_PORT ?? env.PORT ?? 8787);
  return {
    host: env.SUBBOOK_HOST ?? env.HOST ?? '127.0.0.1',
    port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 8787,
    dbPath: env.SUBBOOK_DB ?? path.resolve(process.cwd(), 'data', 'subbook.sqlite3'),
    corsOrigin: env.SUBBOOK_CORS_ORIGIN ?? true
  };
}
