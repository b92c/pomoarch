import {
  LOCKOUT_MINUTES,
  MAX_FAILED_LOGINS,
  MAX_TASKS_PER_USER,
  SESSION_TTL_SECONDS,
} from '../security.js';

async function insertTasksBatch(client, userId, tasks) {
  if (!tasks.length) return;
  const values = [];
  const placeholders = [];
  for (let i = 0; i < tasks.length; i += 1) {
    const task = tasks[i];
    const base = i * 9;
    placeholders.push(
      `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, NOW())`
    );
    values.push(
      task.id,
      userId,
      task.text,
      task.tag,
      task.est,
      task.donePomos,
      task.completed,
      task.xpAwarded,
      i
    );
  }
  await client.query(
    `INSERT INTO tasks (
       id, user_id, text, tag, est, done_pomos, completed, xp_awarded, position, updated_at
     )
     VALUES ${placeholders.join(', ')}`,
    values
  );
}

function mapProgressRow(row) {
  return row
    ? {
        completedPomos: row.completed_pomos,
        focusMinutesTotal: row.focus_minutes_total,
        streak: row.streak,
        xp: row.xp,
        level: row.level,
        cycle: row.cycle,
        activeQuestId: row.active_quest_id,
        config: row.config || {},
      }
    : {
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

function mapTaskRow(row) {
  return {
    id: row.id,
    text: row.text,
    tag: row.tag,
    est: row.est,
    donePomos: row.done_pomos,
    completed: row.completed,
    xpAwarded: row.xp_awarded,
  };
}

export function createPgRepository(pool) {
  return {
    async findUserByEmail(email) {
      const { rows } = await pool.query(
        `SELECT id, email, display_name, password_hash, failed_login_attempts, locked_until, created_at
         FROM users
         WHERE email = $1`,
        [email]
      );
      return rows[0] || null;
    },

    async createUser({ email, displayName, passwordHash }) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query(
          `INSERT INTO users (email, display_name, password_hash)
           VALUES ($1, $2, $3)
           RETURNING id, email, display_name, created_at`,
          [email, displayName, passwordHash]
        );
        const user = rows[0];
        await client.query(
          `INSERT INTO user_progress (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
          [user.id]
        );
        await client.query('COMMIT');
        return user;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async recordFailedLogin(userId) {
      const { rows } = await pool.query(
        `UPDATE users
         SET failed_login_attempts = CASE
               WHEN locked_until IS NOT NULL AND locked_until <= NOW() THEN 1
               ELSE failed_login_attempts + 1
             END,
             locked_until = CASE
               WHEN locked_until IS NOT NULL AND locked_until <= NOW() THEN NULL
               WHEN failed_login_attempts + 1 >= $2 THEN NOW() + ($3 * INTERVAL '1 minute')
               ELSE locked_until
             END,
             updated_at = NOW()
         WHERE id = $1
         RETURNING failed_login_attempts, locked_until`,
        [userId, MAX_FAILED_LOGINS, LOCKOUT_MINUTES]
      );
      return rows[0] || null;
    },

    async resetFailedLogins(userId) {
      await pool.query(
        `UPDATE users
         SET failed_login_attempts = 0, locked_until = NULL, updated_at = NOW()
         WHERE id = $1`,
        [userId]
      );
    },

    async createSession({ userId, tokenHash, ipAddress, userAgent }) {
      const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
      await pool.query(
        `INSERT INTO sessions (user_id, token_hash, expires_at, ip_address, user_agent)
         VALUES ($1, $2, $3, $4, $5)`,
        [userId, tokenHash, expiresAt, ipAddress || null, userAgent ? String(userAgent).slice(0, 255) : null]
      );
      return { expiresAt };
    },

    async findActiveSession(tokenHash) {
      const { rows } = await pool.query(
        `SELECT s.id AS session_id, s.expires_at, u.id, u.email, u.display_name, u.created_at
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
        [tokenHash]
      );
      return rows[0] || null;
    },

    async deleteSession(tokenHash) {
      await pool.query(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash]);
    },

    async purgeExpiredSessions() {
      await pool.query(`DELETE FROM sessions WHERE expires_at <= NOW()`);
    },

    async getUserState(userId) {
      const progressRes = await pool.query(
        `SELECT completed_pomos, focus_minutes_total, streak, xp, level, cycle, active_quest_id, config
         FROM user_progress
         WHERE user_id = $1`,
        [userId]
      );
      const tasksRes = await pool.query(
        `SELECT id, text, tag, est, done_pomos, completed, xp_awarded, position
         FROM tasks
         WHERE user_id = $1
         ORDER BY completed ASC, position ASC`,
        [userId]
      );

      const progress = mapProgressRow(progressRes.rows[0]);
      const tasks = tasksRes.rows.map(mapTaskRow);

      return { progress, tasks };
    },

    async saveUserState(userId, progress, tasks) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(
          `INSERT INTO user_progress (
             user_id, completed_pomos, focus_minutes_total, streak, xp, level, cycle, active_quest_id, config, updated_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, NOW())
           ON CONFLICT (user_id) DO UPDATE SET
             completed_pomos = EXCLUDED.completed_pomos,
             focus_minutes_total = EXCLUDED.focus_minutes_total,
             streak = EXCLUDED.streak,
             xp = EXCLUDED.xp,
             level = EXCLUDED.level,
             cycle = EXCLUDED.cycle,
             active_quest_id = EXCLUDED.active_quest_id,
             config = EXCLUDED.config,
             updated_at = NOW()`,
          [
            userId,
            progress.completedPomos,
            progress.focusMinutesTotal,
            progress.streak,
            progress.xp,
            progress.level,
            progress.cycle,
            progress.activeQuestId,
            JSON.stringify(progress.config || {}),
          ]
        );

        await client.query(`DELETE FROM tasks WHERE user_id = $1`, [userId]);
        await insertTasksBatch(client, userId, tasks);

        await client.query('COMMIT');
        return { progress, tasks };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },

    async importUserState(userId, incomingProgress, incomingTasks) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');

        await client.query(
          `INSERT INTO user_progress (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
          [userId]
        );
        const progressRes = await client.query(
          `SELECT completed_pomos, focus_minutes_total, streak, xp, level, cycle, active_quest_id, config
           FROM user_progress
           WHERE user_id = $1
           FOR UPDATE`,
          [userId]
        );
        const tasksRes = await client.query(
          `SELECT id, text, tag, est, done_pomos, completed, xp_awarded, position
           FROM tasks
           WHERE user_id = $1
           ORDER BY completed ASC, position ASC`,
          [userId]
        );

        const currentProgress = mapProgressRow(progressRes.rows[0]);
        const currentTasks = tasksRes.rows.map(mapTaskRow);

        const existingIds = new Set(currentTasks.map((t) => t.id));
        const mergedTasks = [...currentTasks];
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

        const currentTotalXp = (currentProgress.level - 1) * 100 + currentProgress.xp;
        const incomingTotalXp = (incomingProgress.level - 1) * 100 + incomingProgress.xp;
        const bestTotalXp = Math.max(currentTotalXp, incomingTotalXp);

        const mergedProgress = {
          completedPomos: Math.max(currentProgress.completedPomos, incomingProgress.completedPomos),
          focusMinutesTotal: Math.max(currentProgress.focusMinutesTotal, incomingProgress.focusMinutesTotal),
          streak: Math.max(currentProgress.streak, incomingProgress.streak),
          level: Math.floor(bestTotalXp / 100) + 1,
          xp: bestTotalXp % 100,
          cycle: currentProgress.cycle,
          activeQuestId: currentProgress.activeQuestId || incomingProgress.activeQuestId,
          config: { ...currentProgress.config, ...incomingProgress.config },
        };

        await client.query(
          `INSERT INTO user_progress (
             user_id, completed_pomos, focus_minutes_total, streak, xp, level, cycle, active_quest_id, config, updated_at
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, NOW())
           ON CONFLICT (user_id) DO UPDATE SET
             completed_pomos = EXCLUDED.completed_pomos,
             focus_minutes_total = EXCLUDED.focus_minutes_total,
             streak = EXCLUDED.streak,
             xp = EXCLUDED.xp,
             level = EXCLUDED.level,
             cycle = EXCLUDED.cycle,
             active_quest_id = EXCLUDED.active_quest_id,
             config = EXCLUDED.config,
             updated_at = NOW()`,
          [
            userId,
            mergedProgress.completedPomos,
            mergedProgress.focusMinutesTotal,
            mergedProgress.streak,
            mergedProgress.xp,
            mergedProgress.level,
            mergedProgress.cycle,
            mergedProgress.activeQuestId,
            JSON.stringify(mergedProgress.config || {}),
          ]
        );

        await client.query(`DELETE FROM tasks WHERE user_id = $1`, [userId]);
        await insertTasksBatch(client, userId, orderedTasks);

        await client.query('COMMIT');
        return { progress: mergedProgress, tasks: orderedTasks };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}
