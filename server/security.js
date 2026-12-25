import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(crypto.scrypt);

const SCRYPT_PARAMS = {
  N: 32768,
  r: 8,
  p: 2,
  keyLen: 64,
  maxmem: 64 * 1024 * 1024,
};

export const SESSION_COOKIE_NAME = 'pomoarch_sid';
export const LEGACY_SESSION_COOKIE_NAME = 'pomoarch_sid';
export const SECURE_SESSION_COOKIE_NAME = '__Host-pomoarch_sid';

export function getSessionCookieName(secure = true) {
  return secure ? SECURE_SESSION_COOKIE_NAME : LEGACY_SESSION_COOKIE_NAME;
}

export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days
export const MAX_TASKS_PER_USER = 200;
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MINUTES = 15;

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const ALL_CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(password, salt, SCRYPT_PARAMS.keyLen, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p,
    maxmem: SCRYPT_PARAMS.maxmem,
  });
  return [
    'scrypt',
    SCRYPT_PARAMS.N,
    SCRYPT_PARAMS.r,
    SCRYPT_PARAMS.p,
    salt.toString('hex'),
    Buffer.from(derived).toString('hex'),
  ].join('$');
}

export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, nStr, rStr, pStr, saltHex, hashHex] = parts;
  if (!/^\d+$/.test(nStr) || !/^\d+$/.test(rStr) || !/^\d+$/.test(pStr)) {
    return false;
  }
  const N = Number.parseInt(nStr, 10);
  const r = Number.parseInt(rStr, 10);
  const p = Number.parseInt(pStr, 10);
  if (
    !Number.isInteger(N) ||
    N < 16384 ||
    N > 65536 ||
    (N & (N - 1)) !== 0 ||
    !Number.isInteger(r) ||
    r < 1 ||
    r > 16 ||
    !Number.isInteger(p) ||
    p < 1 ||
    p > 8 ||
    128 * N * r > SCRYPT_PARAMS.maxmem
  ) {
    return false;
  }
  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(hashHex, 'hex');
    if (salt.length < 16 || expected.length !== SCRYPT_PARAMS.keyLen) {
      return false;
    }
    const derived = Buffer.from(
      await scryptAsync(password, salt, expected.length, {
        N,
        r,
        p,
        maxmem: SCRYPT_PARAMS.maxmem,
      })
    );
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// Pre-computed dummy hash for constant-time verification when user email is absent
export const DUMMY_PASSWORD_HASH = await hashPassword(crypto.randomBytes(32).toString('hex'));

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function parseCookies(cookieHeader) {
  const cookies = Object.create(null);
  if (typeof cookieHeader !== 'string' || cookieHeader.length === 0) {
    return cookies;
  }
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key || key in cookies) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function buildSessionCookie(token, maxAgeSeconds, secure = true) {
  const cookieName = getSessionCookieName(secure);
  const parts = [
    `${cookieName}=${encodeURIComponent(token)}`,
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (secure) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function buildClearSessionCookie(secure = true) {
  return buildSessionCookie('', 0, secure);
}

export function buildClearSessionCookies(secure = true) {
  const secureAttr = secure ? '; Secure' : '';
  const headers = [buildClearSessionCookie(secure)];
  if (getSessionCookieName(secure) !== LEGACY_SESSION_COOKIE_NAME) {
    headers.push(`${LEGACY_SESSION_COOKIE_NAME}=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax${secureAttr}`);
  }
  headers.push(`tasks=; Max-Age=0; Path=/; SameSite=Lax${secureAttr}`);
  return headers;
}

export function validateEmail(email) {
  if (typeof email !== 'string') return null;
  if (ALL_CONTROL_CHARS_RE.test(email)) return null;
  const normalized = email.trim().toLowerCase();
  if (normalized.length < 3 || normalized.length > 254) return null;
  if (ALL_CONTROL_CHARS_RE.test(normalized)) return null;
  // Reject whitespace and control characters; enforce basic local@domain.tld structure
  if (!/^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"']+\.[^\s@<>()[\]\\,;:"']{2,}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function validatePassword(password) {
  if (typeof password !== 'string') return null;
  if (password.includes('\u0000')) return null;
  if (password.length < 8 || password.length > 128) return null;
  return password;
}

export function validateDisplayName(name) {
  if (typeof name !== 'string') return null;
  const cleaned = name.trim().replace(/[\u0000-\u001F\u007F]/g, '');
  if (cleaned.length < 1 || cleaned.length > 60) return null;
  return cleaned;
}

function clampInt(val, min, max, fallback) {
  const parsed = Number.parseInt(val, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

export function sanitizeConfig(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return {
    focusMin: clampInt(raw.focusMin, 1, 120, 25),
    shortBreakMin: clampInt(raw.shortBreakMin, 1, 60, 5),
    longBreakMin: clampInt(raw.longBreakMin, 1, 90, 15),
    autoBreak: Boolean(raw.autoBreak),
    autoFocus: Boolean(raw.autoFocus),
    sfxEnabled: raw.sfxEnabled !== false,
    sfxVolume: clampInt(raw.sfxVolume, 0, 100, 50),
    crtEnabled: raw.crtEnabled !== false,
    theme: raw.theme === 'latte' ? 'latte' : 'mocha',
    lang: raw.lang === 'pt' ? 'pt' : 'en',
  };
}

export function sanitizeProgressInput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      completedPomos: 0,
      focusMinutesTotal: 0,
      streak: 0,
      xp: 0,
      level: 1,
      cycle: 1,
      activeQuestId: null,
      config: {},
    };
  }
  const activeQuestIdClean =
    typeof raw.activeQuestId === 'string'
      ? raw.activeQuestId.replace(CONTROL_CHARS_RE, '').trim()
      : '';
  const activeQuestId = activeQuestIdClean.length > 0 ? activeQuestIdClean.slice(0, 64) : null;

  return {
    completedPomos: clampInt(raw.completedPomos, 0, 1000000, 0),
    focusMinutesTotal: clampInt(raw.focusMinutesTotal, 0, 10000000, 0),
    streak: clampInt(raw.streak, 0, 1000000, 0),
    xp: clampInt(raw.xp, 0, 99, 0),
    level: clampInt(raw.level, 1, 100000, 1),
    cycle: clampInt(raw.cycle, 1, 4, 1),
    activeQuestId,
    config: sanitizeConfig(raw.config),
  };
}

export function sanitizeTaskInput(raw, fallbackIndex = 0) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const idClean =
    typeof raw.id === 'string' ? raw.id.replace(CONTROL_CHARS_RE, '').trim() : '';
  const id = idClean.length > 0 ? idClean.slice(0, 64) : `q_${fallbackIndex}`;
  const text =
    typeof raw.text === 'string'
      ? raw.text.replace(CONTROL_CHARS_RE, '').trim().slice(0, 200)
      : '';
  if (text.length === 0) return null;
  const tagRaw =
    typeof raw.tag === 'string'
      ? raw.tag.replace(CONTROL_CHARS_RE, '').trim().replace(/[\[\]]/g, '')
      : 'CODE';
  const tag = tagRaw.slice(0, 14).toUpperCase() || 'CODE';

  return {
    id,
    text,
    tag,
    est: clampInt(raw.est, 1, 99, 1),
    donePomos: clampInt(raw.donePomos, 0, 10000, 0),
    completed: Boolean(raw.completed),
    xpAwarded: Boolean(raw.xpAwarded),
  };
}
