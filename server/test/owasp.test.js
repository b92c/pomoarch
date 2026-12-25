import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createApp } from '../app.js';
import { createPool } from '../db/pool.js';
import { createPgRepository } from '../db/repository.js';
import { createLogger } from '../logger.js';
import {
  LEGACY_SESSION_COOKIE_NAME,
  LOCKOUT_MINUTES,
  MAX_FAILED_LOGINS,
  MAX_TASKS_PER_USER,
  SECURE_SESSION_COOKIE_NAME,
  hashPassword,
  hashSessionToken,
  parseCookies,
  verifyPassword,
} from '../security.js';

const scryptAsync = promisify(crypto.scrypt);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

function defaultProgress() {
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

function createInMemoryRepo() {
  const usersById = new Map();
  const usersByEmail = new Map();
  const sessionsByHash = new Map();
  const stateByUser = new Map();

  return {
    usersById,
    usersByEmail,
    sessionsByHash,
    stateByUser,

    async findUserByEmail(email) {
      return usersByEmail.get(email) || null;
    },

    async createUser({ email, displayName, passwordHash }) {
      if (usersByEmail.has(email)) {
        const err = new Error('duplicate key');
        err.code = '23505';
        throw err;
      }
      const user = {
        id: crypto.randomUUID(),
        email,
        display_name: displayName,
        password_hash: passwordHash,
        failed_login_attempts: 0,
        locked_until: null,
        created_at: new Date(),
      };
      usersById.set(user.id, user);
      usersByEmail.set(email, user);
      stateByUser.set(user.id, {
        progress: defaultProgress(),
        tasks: [],
      });
      return user;
    },

    async recordFailedLogin(userId) {
      const user = usersById.get(userId);
      if (!user) return null;
      const now = Date.now();
      if (user.locked_until && new Date(user.locked_until).getTime() <= now) {
        user.failed_login_attempts = 1;
        user.locked_until = null;
      } else {
        user.failed_login_attempts += 1;
        if (user.failed_login_attempts >= MAX_FAILED_LOGINS) {
          user.locked_until = new Date(now + LOCKOUT_MINUTES * 60 * 1000);
        }
      }
      return {
        failed_login_attempts: user.failed_login_attempts,
        locked_until: user.locked_until,
      };
    },

    async resetFailedLogins(userId) {
      const user = usersById.get(userId);
      if (!user) return;
      user.failed_login_attempts = 0;
      user.locked_until = null;
    },

    async createSession({ userId, tokenHash, ipAddress, userAgent }) {
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
      sessionsByHash.set(tokenHash, {
        session_id: crypto.randomUUID(),
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt,
        ip_address: ipAddress,
        user_agent: userAgent,
      });
      return { expiresAt };
    },

    async findActiveSession(tokenHash) {
      const s = sessionsByHash.get(tokenHash);
      if (!s || s.expires_at.getTime() <= Date.now()) return null;
      const u = usersById.get(s.user_id);
      if (!u) return null;
      return {
        session_id: s.session_id,
        expires_at: s.expires_at,
        id: u.id,
        email: u.email,
        display_name: u.display_name,
        created_at: u.created_at,
      };
    },

    async deleteSession(tokenHash) {
      sessionsByHash.delete(tokenHash);
    },

    async purgeExpiredSessions() {
      const now = Date.now();
      for (const [k, s] of sessionsByHash.entries()) {
        if (s.expires_at.getTime() <= now) sessionsByHash.delete(k);
      }
    },

    async getUserState(userId) {
      return structuredClone(
        stateByUser.get(userId) || {
          progress: defaultProgress(),
          tasks: [],
        }
      );
    },

    async saveUserState(userId, progress, tasks) {
      const saved = { progress: structuredClone(progress), tasks: structuredClone(tasks) };
      stateByUser.set(userId, saved);
      return structuredClone(saved);
    },

    async importUserState(userId, incomingProgress, incomingTasks) {
      const current = stateByUser.get(userId) || {
        progress: defaultProgress(),
        tasks: [],
      };
      const existingIds = new Set(current.tasks.map((t) => t.id));
      const mergedTasks = [...current.tasks];
      for (const task of incomingTasks) {
        if (mergedTasks.length >= MAX_TASKS_PER_USER) break;
        if (!existingIds.has(task.id)) {
          mergedTasks.push(task);
          existingIds.add(task.id);
        }
      }

      const pending = mergedTasks.filter((t) => !t.completed);
      const completed = mergedTasks.filter((t) => t.completed);
      const orderedTasks = [...pending, ...completed];

      const currentTotalXp = (current.progress.level - 1) * 100 + current.progress.xp;
      const incomingTotalXp = (incomingProgress.level - 1) * 100 + incomingProgress.xp;
      const bestTotalXp = Math.max(currentTotalXp, incomingTotalXp);

      const mergedProgress = {
        completedPomos: Math.max(current.progress.completedPomos, incomingProgress.completedPomos),
        focusMinutesTotal: Math.max(current.progress.focusMinutesTotal, incomingProgress.focusMinutesTotal),
        streak: Math.max(current.progress.streak, incomingProgress.streak),
        level: Math.floor(bestTotalXp / 100) + 1,
        xp: bestTotalXp % 100,
        cycle: current.progress.cycle,
        activeQuestId: current.progress.activeQuestId || incomingProgress.activeQuestId,
        config: { ...current.progress.config, ...incomingProgress.config },
      };

      const saved = { progress: structuredClone(mergedProgress), tasks: structuredClone(orderedTasks) };
      stateByUser.set(userId, saved);
      return structuredClone(saved);
    },
  };
}

async function startTestServer(options = {}) {
  const logs = [];
  const repo = options.repo || createInMemoryRepo();
  const logger = createLogger((line) => logs.push(line));
  const appOptions = {
    repo,
    logger,
    isProd: options.isProd ?? true,
    cookieSecure: options.cookieSecure ?? true,
    authRateLimitMax: options.authRateLimitMax ?? 50,
    loginPairRateLimitMax: options.loginPairRateLimitMax ?? 50,
    apiRateLimitMax: options.apiRateLimitMax ?? 500,
  };
  if ('trustProxy' in options) {
    appOptions.trustProxy = options.trustProxy;
  }
  const app = createApp(appOptions);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    app,
    baseUrl,
    repo,
    logs,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function extractCookiePair(setCookieHeader) {
  assert.ok(setCookieHeader, 'Expected Set-Cookie header');
  return setCookieHeader.split(';')[0];
}

function extractRawToken(setCookieHeader) {
  const pair = extractCookiePair(setCookieHeader);
  return decodeURIComponent(pair.slice(pair.indexOf('=') + 1));
}

async function registerUser(baseUrl, { displayName, email, password = 'StrongPassword1!' }) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
    body: JSON.stringify({ displayName, email, password }),
  });
  assert.equal(res.status, 201);
  const cookie = extractCookiePair(res.headers.get('set-cookie'));
  const { user } = await res.json();
  return { cookie, user, setCookie: res.headers.get('set-cookie') };
}

test('A01: unauthenticated /api/state and /api/state/import return 401', async () => {
  const srv = await startTestServer();
  try {
    const getRes = await fetch(`${srv.baseUrl}/api/state`);
    assert.equal(getRes.status, 401);

    const putRes = await fetch(`${srv.baseUrl}/api/state`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
      },
      body: JSON.stringify({ progress: {}, tasks: [] }),
    });
    assert.equal(putRes.status, 401);

    const importRes = await fetch(`${srv.baseUrl}/api/state/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
      },
      body: JSON.stringify({ progress: {}, tasks: [] }),
    });
    assert.equal(importRes.status, 401);
  } finally {
    await srv.close();
  }
});

test('A01: CSRF protection blocks missing header, cross-site Fetch Metadata, mismatched Origin host and scheme', async () => {
  const srv = await startTestServer();
  const prevAppOrigin = process.env.APP_ORIGIN;
  try {
    const noHeaderRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@example.com', password: 'password123' }),
    });
    assert.equal(noHeaderRes.status, 403);

    const crossSiteRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        'Sec-Fetch-Site': 'cross-site',
      },
      body: JSON.stringify({ email: 'a@example.com', password: 'password123' }),
    });
    assert.equal(crossSiteRes.status, 403);

    const evilOriginRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        Origin: 'https://evil.example',
      },
      body: JSON.stringify({ email: 'a@example.com', password: 'password123' }),
    });
    assert.equal(evilOriginRes.status, 403);

    // Mismatched scheme (http vs https APP_ORIGIN) must be rejected
    process.env.APP_ORIGIN = 'https://pomoarch.example.com';
    const schemeMismatchRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        Origin: 'http://pomoarch.example.com',
      },
      body: JSON.stringify({ email: 'a@example.com', password: 'password123' }),
    });
    assert.equal(schemeMismatchRes.status, 403);
  } finally {
    if (prevAppOrigin === undefined) {
      delete process.env.APP_ORIGIN;
    } else {
      process.env.APP_ORIGIN = prevAppOrigin;
    }
    await srv.close();
  }
});

test('A01: static file allowlist blocks server/, .env, package.json, Dockerfile, traversal and serves allowed assets', async () => {
  const srv = await startTestServer();
  try {
    for (const p of ['/server/index.js', '/.env', '/package.json', '/Dockerfile', '/../package.json']) {
      const res = await fetch(`${srv.baseUrl}${p}`);
      assert.equal(res.status, 404, `Expected 404 for ${p}, got ${res.status}`);
    }
    const htmlRes = await fetch(`${srv.baseUrl}/index.html`);
    assert.equal(htmlRes.status, 200);

    const fontRes = await fetch(`${srv.baseUrl}/fonts/jetbrains-mono-latin.woff2`);
    assert.equal(fontRes.status, 200);
  } finally {
    await srv.close();
  }
});

test('A01: strict tenant isolation on PUT /api/state and POST /api/state/import with 200-task merge cap', async () => {
  const srv = await startTestServer();
  try {
    const alice = await registerUser(srv.baseUrl, { displayName: 'Alice', email: 'alice@example.com' });
    const bob = await registerUser(srv.baseUrl, { displayName: 'Bob', email: 'bob@example.com' });
    assert.notEqual(alice.user.id, bob.user.id);

    // Alice tries to overwrite Bob's state by injecting user_id into PUT body
    const saveA = await fetch(`${srv.baseUrl}/api/state`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        Cookie: alice.cookie,
      },
      body: JSON.stringify({
        user_id: bob.user.id,
        userId: bob.user.id,
        progress: { level: 9, xp: 50, completedPomos: 12 },
        tasks: [{ id: 'a1', text: 'Alice quest', tag: 'CODE', est: 2, donePomos: 0, completed: false }],
      }),
    });
    assert.equal(saveA.status, 200);

    // Bob's state must remain untouched
    let stateB = await (await fetch(`${srv.baseUrl}/api/state`, { headers: { Cookie: bob.cookie } })).json();
    assert.equal(stateB.progress.level, 1);
    assert.equal(stateB.tasks.length, 0);

    // Alice tries to import into Bob's account via forged user_id / userId
    // Use compact task objects so 200 tasks stay well under the 16kb JSON body limit
    const importTasks = Array.from({ length: MAX_TASKS_PER_USER }, (_, i) => ({
      id: `i${i}`,
      text: `T${i}`,
      completed: i % 2 === 0,
    }));
    const importA = await fetch(`${srv.baseUrl}/api/state/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        Cookie: alice.cookie,
      },
      body: JSON.stringify({
        user_id: bob.user.id,
        userId: bob.user.id,
        progress: { level: 10, xp: 20, completedPomos: 30, streak: 7 },
        tasks: importTasks,
      }),
    });
    assert.equal(importA.status, 200);
    const importedA = await importA.json();
    assert.equal(importedA.tasks.length, MAX_TASKS_PER_USER);
    assert.equal(importedA.tasks[0].id, 'a1');
    assert.equal(importedA.progress.level, 10);
    assert.equal(importedA.progress.xp, 20);
    assert.equal(importedA.progress.completedPomos, 30);

    // Bob's state must still remain untouched
    stateB = await (await fetch(`${srv.baseUrl}/api/state`, { headers: { Cookie: bob.cookie } })).json();
    assert.equal(stateB.progress.level, 1);
    assert.equal(stateB.tasks.length, 0);

    // Reject > 200 tasks on POST /api/state/import (compact objects keep body < 16kb)
    const tooMany = Array.from({ length: MAX_TASKS_PER_USER + 1 }, (_, i) => ({
      id: `o${i}`,
      text: `T${i}`,
    }));
    const overImport = await fetch(`${srv.baseUrl}/api/state/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        Cookie: alice.cookie,
      },
      body: JSON.stringify({ progress: {}, tasks: tooMany }),
    });
    assert.equal(overImport.status, 400);
  } finally {
    await srv.close();
  }
});

test('A02: scrypt parameters (N=32768 new, N=16384 legacy, out-of-bounds rejected safely)', async () => {
  const hash1 = await hashPassword('SamePassword123!');
  const hash2 = await hashPassword('SamePassword123!');
  assert.match(hash1, /^scrypt\$32768\$8\$2\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.notEqual(hash1, hash2);
  assert.equal(await verifyPassword('SamePassword123!', hash1), true);
  assert.equal(await verifyPassword('WrongPassword!', hash1), false);

  // Legacy N=16384, r=8, p=1 hash still verifies cleanly
  const salt = crypto.randomBytes(16);
  const legacyDerived = await scryptAsync('LegacyPassword1!', salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  const legacyHash = ['scrypt', 16384, 8, 1, salt.toString('hex'), Buffer.from(legacyDerived).toString('hex')].join('$');
  assert.equal(await verifyPassword('LegacyPassword1!', legacyHash), true);
  assert.equal(await verifyPassword('WrongPassword!', legacyHash), false);

  // Out-of-bounds and non-power-of-two params return false without throwing
  const dummySalt = 'a'.repeat(32);
  const dummyDigest = 'b'.repeat(128);
  assert.equal(await verifyPassword('x', `scrypt$1048576$32$16$${dummySalt}$${dummyDigest}`), false);
  assert.equal(await verifyPassword('x', `scrypt$15000$8$1$${dummySalt}$${dummyDigest}`), false);
  assert.equal(await verifyPassword('x', `scrypt$32767$8$1$${dummySalt}$${dummyDigest}`), false);
});

test('A02: __Host- session cookie attributes, legacy cookie rejected in secure mode, first-wins parseCookies', async () => {
  const srv = await startTestServer({ isProd: true, cookieSecure: true });
  try {
    const reg = await registerUser(srv.baseUrl, {
      displayName: 'CryptoUser',
      email: 'crypto@example.com',
      password: 'SamePassword123!',
    });
    assert.ok(reg.setCookie.startsWith(`${SECURE_SESSION_COOKIE_NAME}=`));
    assert.match(reg.setCookie, /HttpOnly/i);
    assert.match(reg.setCookie, /SameSite=Lax/i);
    assert.match(reg.setCookie, /Secure/i);
    assert.match(reg.setCookie, /Path=\//i);
    assert.doesNotMatch(reg.setCookie, /;\s*Domain=/i);

    const rawToken = extractRawToken(reg.setCookie);
    assert.equal(srv.repo.sessionsByHash.has(rawToken), false);
    assert.equal(srv.repo.sessionsByHash.has(hashSessionToken(rawToken)), true);

    const storedUser = srv.repo.usersByEmail.get('crypto@example.com');
    assert.notEqual(storedUser.password_hash, 'SamePassword123!');
    assert.ok(storedUser.password_hash.startsWith('scrypt$32768$8$2$'));

    // Sending only legacy pomoarch_sid cookie is rejected when cookieSecure: true
    const legacyOnlyRes = await fetch(`${srv.baseUrl}/api/state`, {
      headers: { Cookie: `${LEGACY_SESSION_COOKIE_NAME}=${rawToken}` },
    });
    assert.equal(legacyOnlyRes.status, 401);

    // First-wins cookie parsing prevents duplicate tossed cookie from overriding the first cookie
    const parsed = parseCookies(`${SECURE_SESSION_COOKIE_NAME}=real; ${SECURE_SESSION_COOKIE_NAME}=attacker`);
    assert.equal(parsed[SECURE_SESSION_COOKIE_NAME], 'real');

    const dupCookieRes = await fetch(`${srv.baseUrl}/api/auth/me`, {
      headers: { Cookie: `${SECURE_SESSION_COOKIE_NAME}=${rawToken}; ${SECURE_SESSION_COOKIE_NAME}=attacker` },
    });
    assert.equal((await dupCookieRes.json()).authenticated, true);
  } finally {
    await srv.close();
  }
});

test('A02: createPool enforces TLS for remote dotted hostnames in production', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevSslMode = process.env.PGSSLMODE;
  const prevAllowInsecure = process.env.ALLOW_INSECURE_REMOTE_DB;
  try {
    process.env.NODE_ENV = 'production';
    process.env.PGSSLMODE = 'disable';
    delete process.env.ALLOW_INSECURE_REMOTE_DB;

    assert.throws(
      () => createPool('postgresql://user:pass@db.evil.example.com:5432/pomoarch'),
      /Refusing to connect to remote PostgreSQL host/i
    );

    // Single-label Docker service hostname is allowed
    const internalPool = createPool('postgresql://user:pass@postgres:5432/pomoarch');
    await internalPool.end();

    // verify-full is allowed for remote dotted hostname
    process.env.PGSSLMODE = 'verify-full';
    const tlsPool = createPool('postgresql://user:pass@db.example.com:5432/pomoarch');
    await tlsPool.end();
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevSslMode === undefined) delete process.env.PGSSLMODE;
    else process.env.PGSSLMODE = prevSslMode;
    if (prevAllowInsecure === undefined) delete process.env.ALLOW_INSECURE_REMOTE_DB;
    else process.env.ALLOW_INSECURE_REMOTE_DB = prevAllowInsecure;
  }
});

test('A03 / A05: strict self-only CSP, Cache-Control no-store, no X-Powered-By, SQLi safety, 16kb limit', async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const csp = res.headers.get('content-security-policy');
    assert.ok(csp.includes("script-src 'self'"));
    assert.ok(csp.includes("style-src 'self'"));
    assert.ok(csp.includes("font-src 'self'"));
    assert.ok(csp.includes("object-src 'none'"));
    assert.ok(csp.includes("frame-ancestors 'none'"));
    assert.equal(csp.includes('fonts.googleapis.com'), false);
    assert.equal(csp.includes('fonts.gstatic.com'), false);

    // SQLi payload in login email is rejected safely
    const sqliRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: "' OR '1'='1", password: 'password123' }),
    });
    assert.equal(sqliRes.status, 401);

    // Oversized body (> 16kb) returns 413
    const hugeBody = JSON.stringify({ padding: 'x'.repeat(20 * 1024) });
    const bigRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: hugeBody,
    });
    assert.equal(bigRes.status, 413);
  } finally {
    await srv.close();
  }
});

test('A03 / A05: null bytes rejected in auth, sanitized in tasks, and duplicate 64-char task IDs deduplicated', async () => {
  const srv = await startTestServer();
  try {
    const nullRegEmail = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ displayName: 'Null', email: 'null\u0000@example.com', password: 'ValidPassword1!' }),
    });
    assert.equal(nullRegEmail.status, 400);

    const nullRegPw = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ displayName: 'Null', email: 'nullpw@example.com', password: 'Valid\u0000Password1!' }),
    });
    assert.equal(nullRegPw.status, 400);

    const nullLoginEmail = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: 'null\u0000@example.com', password: 'ValidPassword1!' }),
    });
    assert.equal(nullLoginEmail.status, 401);

    const nullLoginPw = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: 'null@example.com', password: 'Valid\u0000Password1!' }),
    });
    assert.equal(nullLoginPw.status, 401);

    const user = await registerUser(srv.baseUrl, { displayName: 'Sanitize', email: 'san@example.com' });
    const longId = 'x'.repeat(64);
    const saveRes = await fetch(`${srv.baseUrl}/api/state`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        Cookie: user.cookie,
      },
      body: JSON.stringify({
        progress: { activeQuestId: `active\u0000id` },
        tasks: [
          { id: `${longId}`, text: 'First\u0000Task', tag: 'CO\u0000DE', est: 1 },
          { id: `${longId}`, text: 'Second\u0000Task', tag: 'OPS\u0000', est: 2 },
        ],
      }),
    });
    assert.equal(saveRes.status, 200);
    const saved = await saveRes.json();
    assert.equal(saved.tasks.length, 2);
    assert.equal(saved.tasks[0].id.length, 64);
    assert.equal(saved.tasks[1].id.length, 64);
    assert.notEqual(saved.tasks[0].id, saved.tasks[1].id);
    assert.equal(saved.tasks[0].text.includes('\u0000'), false);
    assert.equal(saved.tasks[0].tag.includes('\u0000'), false);
    assert.equal(saved.progress.activeQuestId.includes('\u0000'), false);
  } finally {
    await srv.close();
  }
});

test('A05: malformed JSON returns 400 and unhandled repo error never leaks stack or DB credentials', async () => {
  const repo = createInMemoryRepo();
  repo.getUserState = async () => {
    throw new Error('postgresql://admin:supersecret@db.internal/pomoarch failed');
  };
  const srv = await startTestServer({ repo });
  try {
    const badJsonRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: '{not-valid-json',
    });
    assert.equal(badJsonRes.status, 400);
    assert.deepEqual(await badJsonRes.json(), { error: 'Invalid JSON payload' });

    const user = await registerUser(srv.baseUrl, { displayName: 'Err', email: 'err@example.com' });
    const errRes = await fetch(`${srv.baseUrl}/api/state`, {
      headers: { Cookie: user.cookie },
    });
    assert.equal(errRes.status, 500);
    const errBody = await errRes.text();
    assert.deepEqual(JSON.parse(errBody), { error: 'Internal server error' });
    assert.equal(errBody.includes('supersecret'), false);
    assert.equal(errBody.includes('postgresql://admin:supersecret'), false);
    assert.equal(errBody.includes('at '), false);

    const allLogs = srv.logs.join('\n');
    assert.equal(allLogs.includes('supersecret'), false);
    assert.equal(allLogs.includes('admin:supersecret'), false);
  } finally {
    await srv.close();
  }
});

test('A04 / A07: trust proxy is fail-closed by default and respects explicit trustProxy=1', async () => {
  const defaultSrv = await startTestServer({ authRateLimitMax: 2, loginPairRateLimitMax: 50 });
  try {
    assert.equal(defaultSrv.app.get('trust proxy'), false);
    for (let i = 0; i < 2; i += 1) {
      await fetch(`${defaultSrv.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PomoArch',
          'X-Forwarded-For': `203.0.113.${i + 1}`,
        },
        body: JSON.stringify({ email: 'spoof@example.com', password: 'password123' }),
      });
    }
    const blocked = await fetch(`${defaultSrv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        'X-Forwarded-For': '203.0.113.99',
      },
      body: JSON.stringify({ email: 'spoof@example.com', password: 'password123' }),
    });
    assert.equal(blocked.status, 429);
  } finally {
    await defaultSrv.close();
  }

  const proxiedSrv = await startTestServer({
    trustProxy: 1,
    authRateLimitMax: 2,
    loginPairRateLimitMax: 50,
  });
  try {
    assert.equal(proxiedSrv.app.get('trust proxy'), 1);
    for (let i = 0; i < 2; i += 1) {
      const r = await fetch(`${proxiedSrv.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'PomoArch',
          'X-Forwarded-For': '198.51.100.10',
        },
        body: JSON.stringify({ email: 'p@example.com', password: 'password123' }),
      });
      assert.equal(r.status, 401);
    }
    // Same spoofed IP hits 429
    const sameIpBlocked = await fetch(`${proxiedSrv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        'X-Forwarded-For': '198.51.100.10',
      },
      body: JSON.stringify({ email: 'p@example.com', password: 'password123' }),
    });
    assert.equal(sameIpBlocked.status, 429);

    // Different client IP behind proxy is allowed
    const otherIpOk = await fetch(`${proxiedSrv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        'X-Forwarded-For': '198.51.100.11',
      },
      body: JSON.stringify({ email: 'p@example.com', password: 'password123' }),
    });
    assert.equal(otherIpOk.status, 401);
  } finally {
    await proxiedSrv.close();
  }
});

test('A04 / A07: generic login errors, lockout anti-enumeration, lockout expiry reset, task cap 200', async () => {
  const srv = await startTestServer({ authRateLimitMax: 50, loginPairRateLimitMax: 50 });
  try {
    const reg = await registerUser(srv.baseUrl, {
      displayName: 'Real',
      email: 'real@example.com',
      password: 'ValidPassword1!',
    });

    const unknownRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: 'nobody@example.com', password: 'ValidPassword1!' }),
    });
    const wrongPwRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: 'real@example.com', password: 'WrongPassword1!' }),
    });
    const unknownBody = await unknownRes.json();
    const wrongPwBody = await wrongPwRes.json();
    assert.equal(unknownRes.status, 401);
    assert.equal(wrongPwRes.status, 401);
    assert.deepEqual(unknownBody, wrongPwBody);

    // 4 more failed logins (total 5) trigger lockout
    for (let i = 1; i < MAX_FAILED_LOGINS; i += 1) {
      const r = await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
        body: JSON.stringify({ email: 'real@example.com', password: 'WrongPassword1!' }),
      });
      assert.equal(r.status, 401);
    }

    // Locked account returns generic 401 matching unknown-email/wrong-password body
    const lockedRes = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: 'real@example.com', password: 'ValidPassword1!' }),
    });
    assert.equal(lockedRes.status, 401);
    assert.deepEqual(await lockedRes.json(), unknownBody);

    // Once locked_until expires, a single failed login resets failed_login_attempts to 1 (not re-locked)
    const userRecord = srv.repo.usersByEmail.get('real@example.com');
    userRecord.locked_until = new Date(Date.now() - 1000);
    const postExpiryFail = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: 'real@example.com', password: 'WrongPassword1!' }),
    });
    assert.equal(postExpiryFail.status, 401);
    assert.equal(userRecord.failed_login_attempts, 1);
    assert.equal(userRecord.locked_until, null);

    // Cap > 200 tasks rejected with 400
    const tooMany = Array.from({ length: MAX_TASKS_PER_USER + 1 }, (_, i) => ({
      id: `t${i}`,
      text: `Task ${i}`,
      tag: 'CODE',
      est: 1,
    }));
    const capRes = await fetch(`${srv.baseUrl}/api/state`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        Cookie: reg.cookie,
      },
      body: JSON.stringify({ progress: {}, tasks: tooMany }),
    });
    assert.equal(capRes.status, 400);
  } finally {
    await srv.close();
  }
});

test('A07: weak password rejected, duplicate register 409, session rotation on register & login, expiration & logout', async () => {
  const srv = await startTestServer({ authRateLimitMax: 50, loginPairRateLimitMax: 50 });
  try {
    const weakRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ displayName: 'Weak', email: 'weak@example.com', password: '123' }),
    });
    assert.equal(weakRes.status, 400);

    const first = await registerUser(srv.baseUrl, {
      displayName: 'Lock',
      email: 'lock@example.com',
      password: 'CorrectPassword1!',
    });

    // Duplicate registration returns 409
    const dupRes = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ displayName: 'Dup', email: 'lock@example.com', password: 'CorrectPassword1!' }),
    });
    assert.equal(dupRes.status, 409);

    // Successful registration revokes any pre-existing session cookie
    const second = await fetch(`${srv.baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        Cookie: first.cookie,
      },
      body: JSON.stringify({ displayName: 'Second', email: 'second@example.com', password: 'CorrectPassword1!' }),
    });
    assert.equal(second.status, 201);
    const secondCookie = extractCookiePair(second.headers.get('set-cookie'));
    const firstMeAfterReg = await fetch(`${srv.baseUrl}/api/auth/me`, { headers: { Cookie: first.cookie } });
    assert.equal((await firstMeAfterReg.json()).authenticated, false);

    // Login rotates session token
    const loginOk = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PomoArch',
        Cookie: secondCookie,
      },
      body: JSON.stringify({ email: 'lock@example.com', password: 'CorrectPassword1!' }),
    });
    assert.equal(loginOk.status, 200);
    const newCookie = extractCookiePair(loginOk.headers.get('set-cookie'));
    assert.notEqual(secondCookie, newCookie);

    // Old token must be revoked immediately
    const oldMe = await fetch(`${srv.baseUrl}/api/auth/me`, { headers: { Cookie: secondCookie } });
    assert.equal((await oldMe.json()).authenticated, false);

    // Expired session in DB is rejected
    const rawNewToken = extractRawToken(loginOk.headers.get('set-cookie'));
    const sessionRecord = srv.repo.sessionsByHash.get(hashSessionToken(rawNewToken));
    sessionRecord.expires_at = new Date(Date.now() - 1000);
    const expiredMe = await fetch(`${srv.baseUrl}/api/auth/me`, { headers: { Cookie: newCookie } });
    assert.equal((await expiredMe.json()).authenticated, false);

    // Restore expiry and verify logout revokes session & clears cookies
    sessionRecord.expires_at = new Date(Date.now() + 60_000);
    const logoutRes = await fetch(`${srv.baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'X-Requested-With': 'PomoArch', Cookie: newCookie },
    });
    assert.equal(logoutRes.status, 204);
    const clearedCookies = logoutRes.headers.getSetCookie();
    assert.ok(clearedCookies.some((c) => c.startsWith(`${SECURE_SESSION_COOKIE_NAME}=`) && /Max-Age=0/i.test(c)));
    assert.ok(clearedCookies.some((c) => c.startsWith(`${LEGACY_SESSION_COOKIE_NAME}=`) && /Max-Age=0/i.test(c)));
    const afterLogoutMe = await fetch(`${srv.baseUrl}/api/auth/me`, { headers: { Cookie: newCookie } });
    assert.equal((await afterLogoutMe.json()).authenticated, false);
  } finally {
    await srv.close();
  }
});

test('A07: per-(ip, email) limiter throttles one target email without locking other emails', async () => {
  const srv = await startTestServer({ authRateLimitMax: 50, loginPairRateLimitMax: 2 });
  try {
    for (let i = 0; i < 2; i += 1) {
      const r = await fetch(`${srv.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
        body: JSON.stringify({ email: 'target@example.com', password: 'password123' }),
      });
      assert.equal(r.status, 401);
    }
    const targetLimited = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: 'target@example.com', password: 'password123' }),
    });
    assert.equal(targetLimited.status, 429);

    const otherEmail = await fetch(`${srv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: 'other@example.com', password: 'password123' }),
    });
    assert.equal(otherEmail.status, 401);
  } finally {
    await srv.close();
  }
});

test('A07: authLimiter and apiLimiter return 429 when exceeded', async () => {
  const authSrv = await startTestServer({ authRateLimitMax: 3, loginPairRateLimitMax: 50 });
  try {
    for (let i = 0; i < 3; i += 1) {
      await fetch(`${authSrv.baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
        body: JSON.stringify({ email: `nobody${i}@example.com`, password: 'password123' }),
      });
    }
    const limited = await fetch(`${authSrv.baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PomoArch' },
      body: JSON.stringify({ email: 'nobody9@example.com', password: 'password123' }),
    });
    assert.equal(limited.status, 429);
  } finally {
    await authSrv.close();
  }

  const apiSrv = await startTestServer({ apiRateLimitMax: 3 });
  try {
    for (let i = 0; i < 3; i += 1) {
      const ok = await fetch(`${apiSrv.baseUrl}/api/health`);
      assert.equal(ok.status, 200);
    }
    const limited = await fetch(`${apiSrv.baseUrl}/api/health`);
    assert.equal(limited.status, 429);
  } finally {
    await apiSrv.close();
  }
});

test('A09: logger redacts mixed-case/nested secrets, scrubs DB URLs, and protects canonical fields', () => {
  const lines = [];
  const logger = createLogger((line) => lines.push(line));
  logger.logSecurityEvent('test_event', {
    event: 'spoof',
    level: 'debug',
    ts: 'fake',
    userId: 'u-1',
    password: 'super-secret-password',
    passwordHash: 'scrypt$hash',
    newPassword: 'new-password',
    sessionToken: 'raw-session-token',
    token_hash: 'hash-value',
    cookie: 'pomoarch_sid=abc',
    authorization: 'Bearer xyz',
    DATABASE_URL: 'postgresql://u:p@db.example/app',
    nested: {
      Password: 'nested-password',
      message: 'Failed connecting to postgresql://user:pass@host/db',
    },
  });
  assert.equal(lines.length, 1);
  const parsed = JSON.parse(lines[0]);
  assert.equal(parsed.event, 'test_event');
  assert.notEqual(parsed.ts, 'fake');
  assert.equal(parsed.level, 'debug');
  assert.equal(parsed.userId, 'u-1');
  assert.equal(parsed.password, '[REDACTED]');
  assert.equal(parsed.passwordHash, '[REDACTED]');
  assert.equal(parsed.newPassword, '[REDACTED]');
  assert.equal(parsed.sessionToken, '[REDACTED]');
  assert.equal(parsed.token_hash, '[REDACTED]');
  assert.equal(parsed.cookie, '[REDACTED]');
  assert.equal(parsed.authorization, '[REDACTED]');
  assert.equal(parsed.DATABASE_URL, '[REDACTED]');
  assert.equal(parsed.nested.Password, '[REDACTED]');
  assert.equal(parsed.nested.message, 'Failed connecting to postgresql://[REDACTED]@host/db');
});

test('Frontend static security assertions: index.html and app.js hardening + I18N key parity', () => {
  const html = fs.readFileSync(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  assert.equal((html.match(/\bstyle=/gi) || []).length, 0);
  assert.equal((html.match(/data-i18n-html/gi) || []).length, 0);
  assert.equal((html.match(/fonts\.googleapis\.com/gi) || []).length, 0);
  assert.match(html, /<form[^>]*\bid="loginForm"[^>]*\bmethod="post"|<form[^>]*\bmethod="post"[^>]*\bid="loginForm"/i);
  assert.match(html, /<form[^>]*\bid="registerForm"[^>]*\bmethod="post"|<form[^>]*\bmethod="post"[^>]*\bid="registerForm"/i);

  const appJs = fs.readFileSync(path.join(PROJECT_ROOT, 'app.js'), 'utf8');
  const taskCookieWrites = appJs.match(/document\.cookie\s*=\s*`tasks=[^`]*`/g) || [];
  for (const write of taskCookieWrites) {
    assert.match(write, /Max-Age=0/i, `Unexpected non-expiry tasks cookie write: ${write}`);
  }
  assert.equal((appJs.match(/\.innerHTML\s*=\s*t\(/g) || []).length, 0);

  // Verify I18N.en and I18N.pt key parity
  const lines = appJs.split('\n');
  const startLine = lines.findIndex((l) => l.startsWith('const I18N = {'));
  assert.ok(startLine >= 0, 'Expected I18N object in app.js');
  let depth = 0;
  let endLine = startLine;
  for (let i = startLine; i < lines.length; i += 1) {
    for (const ch of lines[i]) {
      if (ch === '{') depth += 1;
      if (ch === '}') depth -= 1;
    }
    if (depth === 0) {
      endLine = i;
      break;
    }
  }
  const block = lines.slice(startLine, endLine + 1).join('\n');
  const I18N = new Function(`${block}; return I18N;`)();
  const enKeys = Object.keys(I18N.en).sort();
  const ptKeys = Object.keys(I18N.pt).sort();
  assert.deepEqual(enKeys, ptKeys);
});

test(
  'PG integration: repository lifecycle, lockout expiry reset, and transactional state import',
  { skip: !process.env.TEST_DATABASE_URL },
  async () => {
    const pool = createPool(process.env.TEST_DATABASE_URL);
    const repo = createPgRepository(pool);
    const email = `pg-test-${crypto.randomUUID()}@example.com`;
    try {
      const schemaSql = fs.readFileSync(path.join(PROJECT_ROOT, 'server', 'db', 'schema.sql'), 'utf8');
      await pool.query(schemaSql);

      const passwordHash = await hashPassword('PgIntegrationPass1!');
      const user = await repo.createUser({ email, displayName: 'PG Tester', passwordHash });

      for (let i = 0; i < MAX_FAILED_LOGINS; i += 1) {
        await repo.recordFailedLogin(user.id);
      }
      await pool.query(`UPDATE users SET locked_until = NOW() - INTERVAL '1 second' WHERE id = $1`, [user.id]);
      const afterExpiry = await repo.recordFailedLogin(user.id);
      assert.equal(afterExpiry.failed_login_attempts, 1);
      assert.equal(afterExpiry.locked_until, null);

      const imported = await repo.importUserState(
        user.id,
        {
          completedPomos: 3,
          focusMinutesTotal: 75,
          streak: 2,
          xp: 40,
          level: 2,
          cycle: 1,
          activeQuestId: 'q1',
          config: { theme: 'mocha' },
        },
        [{ id: 'q1', text: 'PG Task', tag: 'OPS', est: 2, donePomos: 1, completed: false, xpAwarded: false }]
      );
      assert.equal(imported.tasks.length, 1);
      assert.equal(imported.progress.level, 2);

      await pool.query(`DELETE FROM users WHERE id = $1`, [user.id]);
    } finally {
      await pool.end();
    }
  }
);
