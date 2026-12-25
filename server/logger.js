const REDACTED_KEYS = new Set([
  'password',
  'password_hash',
  'passwordhash',
  'newpassword',
  'new_password',
  'token',
  'sessiontoken',
  'session_token',
  'token_hash',
  'tokenhash',
  'cookie',
  'cookies',
  'set-cookie',
  'authorization',
  'database_url',
  'secret',
]);

const DB_URL_CRED_RE = /postgres(?:ql)?:\/\/[^@\s]+@/gi;

export function redactSensitive(value, depth = 0) {
  if (typeof value === 'string') {
    return value.replace(DB_URL_CRED_RE, 'postgresql://[REDACTED]@');
  }
  if (depth > 5 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  const result = {};
  for (const [key, val] of Object.entries(value)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      result[key] = '[REDACTED]';
    } else {
      result[key] = redactSensitive(val, depth + 1);
    }
  }
  return result;
}

export function createLogger(sink = (line) => console.log(line)) {
  return {
    logSecurityEvent(event, meta = {}) {
      const safeMeta = redactSensitive(meta);
      const level = typeof safeMeta?.level === 'string' ? safeMeta.level : 'info';
      const entry = safeMeta && typeof safeMeta === 'object' && !Array.isArray(safeMeta)
        ? { ...safeMeta }
        : {};
      delete entry.level;
      delete entry.ts;
      delete entry.event;
      sink(
        JSON.stringify({
          ...entry,
          ts: new Date().toISOString(),
          level,
          event,
        })
      );
    },
  };
}

export const defaultLogger = createLogger();
