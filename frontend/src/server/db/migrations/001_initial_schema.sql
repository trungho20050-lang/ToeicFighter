-- ToeicPulse Production PostgreSQL Schema (Neon / Supabase compatible)
-- Idempotent forward-only initial migration

CREATE SEQUENCE IF NOT EXISTS tp_global_id_seq START WITH 10000;

CREATE TABLE IF NOT EXISTS tp_users (
  id BIGINT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'USER',
  tier TEXT NOT NULL DEFAULT 'FREE',
  auth_provider TEXT NOT NULL DEFAULT 'LOCAL',
  phone_number TEXT,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  target_score INTEGER NOT NULL DEFAULT 650,
  exam_date TEXT,
  streak_days INTEGER NOT NULL DEFAULT 0,
  last_study_date TEXT,
  last_sprint_date TEXT,
  has_completed_placement BOOLEAN NOT NULL DEFAULT FALSE,
  profile_completed BOOLEAN NOT NULL DEFAULT FALSE,
  current_level TEXT,
  last_active_at TIMESTAMPTZ,
  account_status TEXT NOT NULL DEFAULT 'ACTIVE',
  is_logged_in BOOLEAN NOT NULL DEFAULT FALSE,
  login_count INTEGER NOT NULL DEFAULT 0,
  last_login_at TIMESTAMPTZ,
  last_logout_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tp_refresh_tokens (
  token TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tp_refresh_tokens_user_id ON tp_refresh_tokens (user_id);

CREATE TABLE IF NOT EXISTS tp_phone_otps (
  id BIGINT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
  phone_number TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  is_used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tp_phone_otps_lookup ON tp_phone_otps (user_id, phone_number, created_at DESC);

CREATE TABLE IF NOT EXISTS tp_email_otps (
  id BIGINT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  attempt_count INTEGER NOT NULL DEFAULT 0,
  is_used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tp_email_otps_lookup ON tp_email_otps (user_id, email, created_at DESC);

CREATE TABLE IF NOT EXISTS tp_exams (
  id BIGINT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'MINI',
  duration_sec INTEGER NOT NULL DEFAULT 2700,
  status TEXT NOT NULL DEFAULT 'PUBLISHED',
  payload_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tp_attempts (
  id BIGINT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
  exam_id BIGINT,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  selected_parts JSONB NOT NULL DEFAULT '[]'::jsonb,
  started_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  listen_score INTEGER,
  read_score INTEGER,
  answers_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  placement_state JSONB,
  placement_result JSONB
);
CREATE INDEX IF NOT EXISTS idx_tp_attempts_user_status ON tp_attempts (user_id, status, started_at DESC);

CREATE TABLE IF NOT EXISTS tp_mistakes (
  id BIGINT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
  question_id BIGINT NOT NULL,
  chosen_option TEXT NOT NULL DEFAULT '',
  trap_type TEXT NOT NULL DEFAULT 'GENERAL',
  mastery_level INTEGER NOT NULL DEFAULT 0,
  next_review_at TIMESTAMPTZ NOT NULL,
  UNIQUE (user_id, question_id)
);
CREATE INDEX IF NOT EXISTS idx_tp_mistakes_due ON tp_mistakes (user_id, next_review_at);

CREATE TABLE IF NOT EXISTS tp_flashcards (
  id BIGINT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  phonetic TEXT NOT NULL DEFAULT '',
  meaning TEXT NOT NULL,
  context_sentence TEXT NOT NULL DEFAULT '',
  audio_clip_url TEXT NOT NULL DEFAULT '',
  repetitions INTEGER NOT NULL DEFAULT 0,
  interval_days INTEGER NOT NULL DEFAULT 0,
  ease_factor DOUBLE PRECISION NOT NULL DEFAULT 2.5,
  due_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tp_flashcards_due ON tp_flashcards (user_id, due_at);

CREATE TABLE IF NOT EXISTS tp_ai_cache (
  cache_key TEXT PRIMARY KEY,
  explanation_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tp_question_reports (
  id BIGINT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
  question_id BIGINT NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tp_reports_question ON tp_question_reports (question_id);

CREATE TABLE IF NOT EXISTS tp_media_assets (
  id BIGSERIAL PRIMARY KEY,
  object_key TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  folder TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  uploaded_by BIGINT REFERENCES tp_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_tp_media_assets_folder ON tp_media_assets (folder, created_at DESC);

CREATE TABLE IF NOT EXISTS tp_lead_crm (
  user_id BIGINT PRIMARY KEY REFERENCES tp_users(id) ON DELETE CASCADE,
  lead_status TEXT NOT NULL DEFAULT 'NEW',
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tp_daily_usage (
  user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
  usage_date TEXT NOT NULL,
  ai_chat_count INT NOT NULL DEFAULT 0,
  ai_explain_count INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, usage_date)
);
