import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import {
  DUMMY_PASSWORD_HASH,
  LEGACY_SESSION_COOKIE_NAME,
  MAX_TASKS_PER_USER,
  SESSION_TTL_SECONDS,
  buildClearSessionCookies,
  buildSessionCookie,
  generateSessionToken,
  getSessionCookieName,
  hashPassword,
  hashSessionToken,
  parseCookies,
  sanitizeProgressInput,
  sanitizeTaskInput,
  validateDisplayName,
  validateEmail,
  validatePassword,
  verifyPassword,
} from './security.js';
import { defaultLogger } from './logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');

// Explicit allowlist of public static files (OWASP A01/A05: never expose server/, .env, package.json, Dockerfile)
const STATIC_ALLOWLIST = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/styles.css', 'styles.css'],
  ['/app.js', 'app.js'],
  ['/favicon.svg', 'favicon.svg'],
  ['/favicon.ico', 'favicon.svg'],
  ['/assets/screenshot.png', path.join('assets', 'screenshot.png')],
  ['/fonts/jetbrains-mono-latin.woff2', path.join('fonts', 'jetbrains-mono-latin.woff2')],
  ['/fonts/jetbrains-mono-latin-ext.woff2', path.join('fonts', 'jetbrains-mono-latin-ext.woff2')],
  ['/fonts/press-start-2p-latin.woff2', path.join('fonts', 'press-start-2p-latin.woff2')],
  ['/fonts/press-start-2p-latin-ext.woff2', path.join('fonts', 'press-start-2p-latin-ext.woff2')],
  ['/fonts/vt323-latin.woff2', path.join('fonts', 'vt323-latin.woff2')],
  ['/fonts/vt323-latin-ext.woff2', path.join('fonts', 'vt323-latin-ext.woff2')],
]);

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.display_name || user.displayName,
  };
}

function normalizeOrderedTasks(rawTasks) {
  if (!Array.isArray(rawTasks)) return { error: 'tasks must be an array' };
  if (rawTasks.length > MAX_TASKS_PER_USER) {
    return { error: `Maximum of ${MAX_TASKS_PER_USER} tasks allowed` };
  }
  const seenIds = new Set();
  const pending = [];
  const completed = [];

  for (let i = 0; i < rawTasks.length; i += 1) {
    const task = sanitizeTaskInput(rawTasks[i], i);
    if (!task) continue;
    let uniqueId = task.id;
    let attempt = 0;
    while (seenIds.has(uniqueId)) {
      const suffix = attempt === 0 ? `_${i}` : `_${i}_${attempt}`;
      uniqueId = `${task.id.slice(0, 64 - suffix.length)}${suffix}`;
      attempt += 1;
    }
    seenIds.add(uniqueId);
    const normalized = { ...task, id: uniqueId };
    if (normalized.completed) {
      completed.push(normalized);
    } else {
      pending.push(normalized);
    }
  }
  return { tasks: [...pending, ...completed] };
}

function parseTrustProxy(value) {
  if (value === undefined || value === null || value === '') return false;
  if (typeof value === 'boolean' || typeof value === 'number') return value;
  const trimmed = String(value).trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'false' || lower === '0') return false;
  if (lower === 'true') return true;
  if (/^\d+$/.test(lower)) return Number(lower);
  return trimmed;
}

export function createApp(options = {}) {
  const {
    repo,
    logger = defaultLogger,
    authRateLimitMax = 10,
    loginPairRateLimitMax = 5,
    apiRateLimitMax = 120,
  } = options;
  const isProd = options.isProd ?? !['development', 'test'].includes(process.env.NODE_ENV);
  const cookieSecure = options.cookieSecure ?? (process.env.COOKIE_SECURE !== 'false' && isProd);
  const resolvedTrustProxy = parseTrustProxy(
    options.trustProxy !== undefined ? options.trustProxy : process.env.TRUST_PROXY
  );

  const app = express();
  app.disable('x-powered-by');
  if (resolvedTrustProxy) {
    app.set('trust proxy', resolvedTrustProxy);
  }

  // OWASP A03 / A05: Security headers & strict CSP
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          fontSrc: ["'self'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          frameAncestors: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
      frameguard: { action: 'deny' },
      noSniff: true,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      crossOriginEmbedderPolicy: false,
    })
  );

  // Body size limit to mitigate payload DoS
  app.use(express.json({ limit: '16kb' }));

  // Parse cookies without external dependency
  app.use((req, _res, next) => {
    req.cookies = parseCookies(req.headers.cookie);
    next();
  });

  // General API rate limit
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: apiRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: { error: 'Too many requests, please try again later.' },
  });

  // Strict Auth rate limit (OWASP A07)
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: authRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: { error: 'Too many authentication attempts, please try again later.' },
  });

  // Per-(ip, email) login rate limit (OWASP A07)
  const loginPairLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: loginPairRateLimitMax,
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    keyGenerator: (req) => `${req.ip}:${validateEmail(req.body?.email) || 'invalid'}`,
    message: { error: 'Too many login attempts, please try again later.' },
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', apiLimiter);

  // CSRF Defense: Fetch Metadata + custom header + full Origin check on mutating /api/* requests (OWASP A01)
  app.use('/api', (req, res, next) => {
    if (!MUTATING_METHODS.has(req.method)) return next();

    const safePath = String(req.path).slice(0, 200);
    if (req.headers['sec-fetch-site'] === 'cross-site') {
      logger.logSecurityEvent('csrf_fetch_site_rejected', {
        level: 'warn',
        ip: req.ip,
        path: safePath,
        method: req.method,
      });
      return res.status(403).json({ error: 'Forbidden: cross-site request rejected' });
    }

    const xrw = req.headers['x-requested-with'];
    if (xrw !== 'PomoArch') {
      logger.logSecurityEvent('csrf_header_rejected', {
        level: 'warn',
        ip: req.ip,
        path: safePath,
        method: req.method,
      });
      return res.status(403).json({ error: 'Forbidden: invalid CSRF header' });
    }

    const origin = req.headers.origin;
    if (origin) {
      try {
        const originUrl = new URL(origin);
        const expectedOrigin = process.env.APP_ORIGIN
          ? new URL(process.env.APP_ORIGIN).origin
          : `${req.protocol}://${req.get('host')}`;
        if (originUrl.origin !== expectedOrigin) {
          logger.logSecurityEvent('csrf_origin_mismatch', {
            level: 'warn',
            ip: req.ip,
            path: safePath,
            originHost: originUrl.host,
          });
          return res.status(403).json({ error: 'Forbidden: origin mismatch' });
        }
      } catch {
        return res.status(403).json({ error: 'Forbidden: malformed origin' });
      }
    }

    return next();
  });

  function readSessionCookie(req) {
    const primaryName = getSessionCookieName(cookieSecure);
    return (
      req.cookies?.[primaryName] ||
      (!cookieSecure ? req.cookies?.[LEGACY_SESSION_COOKIE_NAME] : undefined)
    );
  }

  async function resolveSession(req) {
    const rawToken = readSessionCookie(req);
    if (!rawToken || typeof rawToken !== 'string') return null;
    const tokenHash = hashSessionToken(rawToken);
    const session = await repo.findActiveSession(tokenHash);
    if (!session) return null;
    return { tokenHash, user: session };
  }

  async function requireAuth(req, res, next) {
    try {
      const resolved = await resolveSession(req);
      if (!resolved) {
        return res.status(401).json({ error: 'Authentication required' });
      }
      req.user = publicUser(resolved.user);
      req.sessionTokenHash = resolved.tokenHash;
      return next();
    } catch (err) {
      return next(err);
    }
  }

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // Auth: Current session
  app.get('/api/auth/me', async (req, res, next) => {
    try {
      const resolved = await resolveSession(req);
      if (!resolved) {
        return res.json({ authenticated: false, user: null });
      }
      return res.json({ authenticated: true, user: publicUser(resolved.user) });
    } catch (err) {
      return next(err);
    }
  });

  // Auth: Register
  app.post('/api/auth/register', authLimiter, async (req, res, next) => {
    try {
      const email = validateEmail(req.body?.email);
      const password = validatePassword(req.body?.password);
      const displayName = validateDisplayName(req.body?.displayName);

      if (!email) {
        return res.status(400).json({ error: 'Please provide a valid email address.' });
      }
      if (!password) {
        return res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      }
      if (!displayName) {
        return res.status(400).json({ error: 'Display name must be between 1 and 60 characters.' });
      }

      const existing = await repo.findUserByEmail(email);
      if (existing) {
        await hashPassword(password);
        logger.logSecurityEvent('register_duplicate_email', { level: 'warn', ip: req.ip });
        return res.status(409).json({ error: 'Unable to create account with this email.' });
      }

      const passwordHash = await hashPassword(password);
      const user = await repo.createUser({ email, displayName, passwordHash });

      // Session rotation on registration
      const prevToken = readSessionCookie(req);
      if (prevToken) {
        await repo.deleteSession(hashSessionToken(prevToken));
      }
      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      await repo.createSession({
        userId: user.id,
        tokenHash,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.setHeader('Set-Cookie', buildSessionCookie(rawToken, SESSION_TTL_SECONDS, cookieSecure));
      logger.logSecurityEvent('auth_register_success', { ip: req.ip, userId: user.id });
      return res.status(201).json({ user: publicUser(user) });
    } catch (err) {
      if (err && err.code === '23505') {
        return res.status(409).json({ error: 'Unable to create account with this email.' });
      }
      return next(err);
    }
  });

  // Auth: Login
  app.post('/api/auth/login', authLimiter, loginPairLimiter, async (req, res, next) => {
    try {
      const email = validateEmail(req.body?.email);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || password.length === 0 || password.length > 128) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = await repo.findUserByEmail(email);
      if (!user) {
        // Constant-time dummy scrypt verification prevents timing user enumeration
        await verifyPassword(password, DUMMY_PASSWORD_HASH);
        logger.logSecurityEvent('auth_login_failed', { level: 'warn', ip: req.ip, reason: 'unknown_user' });
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
        await verifyPassword(password, DUMMY_PASSWORD_HASH);
        logger.logSecurityEvent('auth_login_locked', { level: 'warn', ip: req.ip, userId: user.id });
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const valid = await verifyPassword(password, user.password_hash);
      if (!valid) {
        await repo.recordFailedLogin(user.id);
        logger.logSecurityEvent('auth_login_failed', { level: 'warn', ip: req.ip, userId: user.id, reason: 'bad_password' });
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      await repo.resetFailedLogins(user.id);

      // Rotate session: revoke any prior cookie session before creating a new one
      const prevToken = readSessionCookie(req);
      if (prevToken) {
        await repo.deleteSession(hashSessionToken(prevToken));
      }

      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      await repo.createSession({
        userId: user.id,
        tokenHash,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
      });

      res.setHeader('Set-Cookie', buildSessionCookie(rawToken, SESSION_TTL_SECONDS, cookieSecure));
      logger.logSecurityEvent('auth_login_success', { ip: req.ip, userId: user.id });
      return res.status(200).json({ user: publicUser(user) });
    } catch (err) {
      return next(err);
    }
  });

  // Auth: Logout
  app.post('/api/auth/logout', async (req, res, next) => {
    try {
      const tokensToDelete = new Set(
        [
          req.cookies?.[getSessionCookieName(true)],
          req.cookies?.[LEGACY_SESSION_COOKIE_NAME],
        ].filter((t) => typeof t === 'string' && t.length > 0)
      );
      for (const rawToken of tokensToDelete) {
        await repo.deleteSession(hashSessionToken(rawToken));
      }
      res.setHeader('Set-Cookie', buildClearSessionCookies(cookieSecure));
      logger.logSecurityEvent('auth_logout', { ip: req.ip });
      return res.status(204).end();
    } catch (err) {
      return next(err);
    }
  });

  // Protected: Read synced state
  app.get('/api/state', requireAuth, async (req, res, next) => {
    try {
      const data = await repo.getUserState(req.user.id);
      return res.json(data);
    } catch (err) {
      return next(err);
    }
  });

  // Protected: Save synced state (strictly scoped to req.user.id, ignores any body user_id)
  app.put('/api/state', requireAuth, async (req, res, next) => {
    try {
      const progress = sanitizeProgressInput(req.body?.progress);
      const { tasks, error } = normalizeOrderedTasks(req.body?.tasks ?? []);
      if (error) {
        return res.status(400).json({ error });
      }
      const saved = await repo.saveUserState(req.user.id, progress, tasks);
      return res.json(saved);
    } catch (err) {
      return next(err);
    }
  });

  // Protected: Merge/import guest local state into authenticated account
  app.post('/api/state/import', requireAuth, async (req, res, next) => {
    try {
      const incomingProgress = sanitizeProgressInput(req.body?.progress);
      const { tasks: incomingTasks, error } = normalizeOrderedTasks(req.body?.tasks ?? []);
      if (error) {
        return res.status(400).json({ error });
      }

      let saved;
      if (typeof repo.importUserState === 'function') {
        saved = await repo.importUserState(req.user.id, incomingProgress, incomingTasks);
      } else {
        const current = await repo.getUserState(req.user.id);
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

        saved = await repo.saveUserState(req.user.id, mergedProgress, orderedTasks);
      }
      logger.logSecurityEvent('state_imported', { ip: req.ip, userId: req.user.id, taskCount: saved.tasks.length });
      return res.json(saved);
    } catch (err) {
      return next(err);
    }
  });

  // Explicit static file routes only
  app.get(/.*/, (req, res) => {
    const allowedRel = STATIC_ALLOWLIST.get(req.path);
    if (!allowedRel) {
      return res.status(404).json({ error: 'Not found' });
    }
    if (req.path === '/' || req.path === '/index.html') {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=3600, must-revalidate');
    }
    if (req.path === '/favicon.ico') {
      res.type('image/svg+xml');
    }
    return res.sendFile(path.join(PROJECT_ROOT, allowedRel));
  });

  // Global error handler (OWASP A05: never leak stack traces or SQL errors)
  app.use((err, req, res, _next) => {
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Payload too large' });
    }
    if (err && err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }
    logger.logSecurityEvent('unhandled_error', {
      level: 'error',
      path: String(req.path).slice(0, 200),
      method: req.method,
      code: err?.code || 'UNKNOWN',
      message: err?.message || 'Unknown error',
    });
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
