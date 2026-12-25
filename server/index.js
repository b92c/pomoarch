import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool } from './db/pool.js';
import { runMigrations } from './db/migrate.js';
import { createPgRepository } from './db/repository.js';
import { createApp } from './app.js';
import { defaultLogger } from './logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.resolve(__dirname, '..', '.env');

// Minimal .env loader (does not override already set environment variables)
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

const port = Number(process.env.PORT) || 8080;
const host = process.env.HOST || '0.0.0.0';
const pool = createPool();
await runMigrations(pool);

const repo = createPgRepository(pool);
const app = createApp({ repo, logger: defaultLogger });

// Periodically purge expired sessions
setInterval(() => {
  repo.purgeExpiredSessions().catch((err) => {
    defaultLogger.logSecurityEvent('session_purge_failed', { level: 'error', message: err.message });
  });
}, 60 * 60 * 1000).unref();

const server = app.listen(port, host, () => {
  defaultLogger.logSecurityEvent('server_started', {
    host,
    port,
    env: process.env.NODE_ENV || 'unset',
  });
});

function shutdown(signal) {
  defaultLogger.logSecurityEvent('server_shutdown', { signal });
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
