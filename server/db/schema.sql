CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE CHECK (char_length(email) BETWEEN 3 AND 254 AND email = LOWER(email)),
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 60),
  password_hash TEXT NOT NULL,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE CHECK (char_length(token_hash) = 64),
  expires_at TIMESTAMPTZ NOT NULL,
  ip_address TEXT CHECK (ip_address IS NULL OR char_length(ip_address) <= 64),
  user_agent TEXT CHECK (user_agent IS NULL OR char_length(user_agent) <= 255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS user_progress (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  completed_pomos INTEGER NOT NULL DEFAULT 0 CHECK (completed_pomos >= 0),
  focus_minutes_total INTEGER NOT NULL DEFAULT 0 CHECK (focus_minutes_total >= 0),
  streak INTEGER NOT NULL DEFAULT 0 CHECK (streak >= 0),
  xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0 AND xp < 100),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  cycle INTEGER NOT NULL DEFAULT 1 CHECK (cycle BETWEEN 1 AND 4),
  active_quest_id TEXT CHECK (active_quest_id IS NULL OR char_length(active_quest_id) <= 64),
  config JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(config) = 'object'),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT NOT NULL CHECK (char_length(id) BETWEEN 1 AND 64),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL CHECK (char_length(text) BETWEEN 1 AND 200),
  tag TEXT NOT NULL CHECK (char_length(tag) BETWEEN 1 AND 14),
  est INTEGER NOT NULL DEFAULT 1 CHECK (est BETWEEN 1 AND 99),
  done_pomos INTEGER NOT NULL DEFAULT 0 CHECK (done_pomos BETWEEN 0 AND 10000),
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  xp_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  position INTEGER NOT NULL DEFAULT 0 CHECK (position >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, id)
);

CREATE INDEX IF NOT EXISTS idx_tasks_user_order ON tasks(user_id, completed, position);

DO $$
BEGIN
  ALTER TABLE users
    ADD CONSTRAINT users_email_lower_len_chk
    CHECK (char_length(email) BETWEEN 3 AND 254 AND email = LOWER(email));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE sessions
    ADD CONSTRAINT sessions_token_hash_len_chk
    CHECK (char_length(token_hash) = 64);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE sessions
    ADD CONSTRAINT sessions_ip_len_chk
    CHECK (ip_address IS NULL OR char_length(ip_address) <= 64);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE sessions
    ADD CONSTRAINT sessions_ua_len_chk
    CHECK (user_agent IS NULL OR char_length(user_agent) <= 255);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE user_progress
    ADD CONSTRAINT user_progress_active_quest_len_chk
    CHECK (active_quest_id IS NULL OR char_length(active_quest_id) <= 64);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE user_progress
    ADD CONSTRAINT user_progress_config_obj_chk
    CHECK (jsonb_typeof(config) = 'object');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE tasks
    ADD CONSTRAINT tasks_done_pomos_max_chk
    CHECK (done_pomos BETWEEN 0 AND 10000);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
