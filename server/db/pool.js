import fs from 'node:fs';
import pg from 'pg';
import { defaultLogger } from '../logger.js';

const { Pool } = pg;

export function createPool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  const isProd = !['development', 'test'].includes(process.env.NODE_ENV);
  const parsedUrl = new URL(connectionString);
  const sslMode = (
    process.env.PGSSLMODE ||
    parsedUrl.searchParams.get('sslmode') ||
    (isProd ? 'verify-full' : 'disable')
  ).toLowerCase();

  let ssl = false;
  if (sslMode === 'disable') {
    if (isProd) {
      const hostname = parsedUrl.hostname.toLowerCase();
      const isLocalOrInternal =
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '::1' ||
        hostname === '[::1]' ||
        !hostname.includes('.');
      if (!isLocalOrInternal && process.env.ALLOW_INSECURE_REMOTE_DB !== 'true') {
        throw new Error(
          `Refusing to connect to remote PostgreSQL host "${hostname}" with PGSSLMODE=disable in production`
        );
      }
    }
  } else if (sslMode === 'require') {
    ssl = { rejectUnauthorized: false };
  } else if (sslMode === 'verify-ca' || sslMode === 'verify-full') {
    ssl = {
      rejectUnauthorized: true,
      ...(process.env.PGSSLROOTCERT
        ? { ca: fs.readFileSync(process.env.PGSSLROOTCERT, 'utf8') }
        : {}),
    };
  } else {
    throw new Error(
      `Unsupported PGSSLMODE: ${sslMode}. Expected disable, require, verify-ca, or verify-full.`
    );
  }

  const pool = new Pool({
    connectionString,
    ssl,
    max: 10,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    statement_timeout: 5000,
    query_timeout: 5000,
    idle_in_transaction_session_timeout: 10000,
  });

  pool.on('error', (err) => {
    defaultLogger.logSecurityEvent('pg_pool_idle_error', {
      level: 'error',
      code: err?.code,
      message: err?.message,
    });
  });

  return pool;
}
