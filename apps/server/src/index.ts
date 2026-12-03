import { buildApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = await buildApp(config);

const shutdown = async (signal: string): Promise<void> => {
  console.log(`[subbook] ${signal} received, shutting down`);
  await app.close();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ host: config.host, port: config.port });
  console.log(`[subbook] listening on http://${config.host}:${config.port}`);
  console.log(`[subbook] sqlite: ${config.dbPath}`);
} catch (error) {
  console.error('[subbook] failed to start', error);
  process.exit(1);
}
