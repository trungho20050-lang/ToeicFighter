import { getDbPool, isDatabaseConfigured } from "./client";
import type { AiExplanation, PlacementResult } from "@/types/toeic";
import type {
  StoredAnswer,
  StoredAttempt,
  StoredEmailOtp,
  StoredExam,
  StoredFlashcard,
  StoredMistake,
  StoredOtp,
  StoredRefreshToken,
  StoredUser,
} from "../store";

const SCHEMA_STATEMENTS: string[] = [
  `CREATE SEQUENCE IF NOT EXISTS tp_global_id_seq START WITH 10000`,
  `CREATE TABLE IF NOT EXISTS tp_users (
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
  )`,
  `ALTER TABLE tp_users ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE tp_users ADD COLUMN IF NOT EXISTS current_level TEXT`,
  `ALTER TABLE tp_users ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ`,
  `ALTER TABLE tp_users ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'ACTIVE'`,
  `ALTER TABLE tp_users ADD COLUMN IF NOT EXISTS is_logged_in BOOLEAN NOT NULL DEFAULT FALSE`,
  `ALTER TABLE tp_users ADD COLUMN IF NOT EXISTS login_count INTEGER NOT NULL DEFAULT 0`,
  `ALTER TABLE tp_users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ`,
  `ALTER TABLE tp_users ADD COLUMN IF NOT EXISTS last_logout_at TIMESTAMPTZ`,
  `CREATE TABLE IF NOT EXISTS tp_refresh_tokens (
    token TEXT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tp_refresh_tokens_user_id ON tp_refresh_tokens (user_id)`,
  `CREATE TABLE IF NOT EXISTS tp_phone_otps (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
    phone_number TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at BIGINT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tp_phone_otps_lookup ON tp_phone_otps (user_id, phone_number, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS tp_email_otps (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at BIGINT NOT NULL,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at BIGINT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tp_email_otps_lookup ON tp_email_otps (user_id, email, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS tp_exams (
    id BIGINT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'MINI',
    duration_sec INTEGER NOT NULL DEFAULT 2700,
    status TEXT NOT NULL DEFAULT 'PUBLISHED',
    payload_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS tp_attempts (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tp_attempts_user_status ON tp_attempts (user_id, status, started_at DESC)`,
  `CREATE TABLE IF NOT EXISTS tp_mistakes (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
    question_id BIGINT NOT NULL,
    chosen_option TEXT NOT NULL DEFAULT '',
    trap_type TEXT NOT NULL DEFAULT 'GENERAL',
    mastery_level INTEGER NOT NULL DEFAULT 0,
    next_review_at TIMESTAMPTZ NOT NULL,
    UNIQUE (user_id, question_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tp_mistakes_due ON tp_mistakes (user_id, next_review_at)`,
  `CREATE TABLE IF NOT EXISTS tp_flashcards (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tp_flashcards_due ON tp_flashcards (user_id, due_at)`,
  `CREATE TABLE IF NOT EXISTS tp_ai_cache (
    cache_key TEXT PRIMARY KEY,
    explanation_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS tp_question_reports (
    id BIGINT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
    question_id BIGINT NOT NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tp_reports_question ON tp_question_reports (question_id)`,
  `CREATE TABLE IF NOT EXISTS tp_media_assets (
    id BIGSERIAL PRIMARY KEY,
    object_key TEXT NOT NULL UNIQUE,
    public_url TEXT NOT NULL,
    folder TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    size_bytes BIGINT NOT NULL,
    uploaded_by BIGINT REFERENCES tp_users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE INDEX IF NOT EXISTS idx_tp_media_assets_folder ON tp_media_assets (folder, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS tp_lead_crm (
    user_id BIGINT PRIMARY KEY REFERENCES tp_users(id) ON DELETE CASCADE,
    lead_status TEXT NOT NULL DEFAULT 'NEW',
    notes TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS tp_daily_usage (
    user_id BIGINT NOT NULL REFERENCES tp_users(id) ON DELETE CASCADE,
    usage_date TEXT NOT NULL,
    ai_chat_count INT NOT NULL DEFAULT 0,
    ai_explain_count INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, usage_date)
  )`,
];

let _schemaReady: Promise<void> | null = null;

export async function ensureDbSchema(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  if (!_schemaReady) {
    _schemaReady = (async () => {
      const pool = getDbPool();
      for (const stmt of SCHEMA_STATEMENTS) {
        await pool.query(stmt);
      }
    })().catch((err) => {
      _schemaReady = null;
      throw err;
    });
  }
  return _schemaReady;
}

export async function dbNextId(): Promise<number> {
  await ensureDbSchema();
  const res = await getDbPool().query<{ id: string }>("SELECT nextval('tp_global_id_seq')::text AS id");
  return Number(res.rows[0].id);
}

export async function dbSeedDefaults(params: {
  adminUser?: StoredUser | null;
  seedExams: StoredExam[];
}): Promise<void> {
  await ensureDbSchema();
  const pool = getDbPool();

  if (params.adminUser) {
    await dbUpsertUser(params.adminUser);
  }

  for (const exam of params.seedExams) {
    await pool.query(
      `INSERT INTO tp_exams (id, code, title, type, duration_sec, status, payload_json, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::timestamptz)
       ON CONFLICT (code) DO NOTHING`,
      [
        exam.id,
        exam.code,
        exam.title,
        exam.type,
        exam.durationSec,
        exam.status,
        JSON.stringify(exam),
        exam.createdAt,
      ],
    );
  }
}

export interface DbSnapshot {
  users: StoredUser[];
  refreshTokens: StoredRefreshToken[];
  otps: StoredOtp[];
  emailOtps: StoredEmailOtp[];
  exams: StoredExam[];
  attempts: StoredAttempt[];
  mistakes: StoredMistake[];
  flashcards: StoredFlashcard[];
  aiCache: Map<string, AiExplanation>;
  reports: { id?: number; userId: number; questionId: number; reason: string; createdAt: string }[];
}

export async function dbLoadSnapshot(): Promise<DbSnapshot> {
  await ensureDbSchema();
  const pool = getDbPool();

  const [
    usersRes,
    tokensRes,
    phoneOtpsRes,
    emailOtpsRes,
    examsRes,
    attemptsRes,
    mistakesRes,
    flashcardsRes,
    aiCacheRes,
    reportsRes,
  ] = await Promise.all([
    pool.query("SELECT * FROM tp_users ORDER BY id ASC"),
    pool.query("SELECT * FROM tp_refresh_tokens"),
    pool.query("SELECT * FROM tp_phone_otps ORDER BY created_at ASC"),
    pool.query("SELECT * FROM tp_email_otps ORDER BY created_at ASC"),
    pool.query("SELECT * FROM tp_exams ORDER BY id ASC"),
    pool.query("SELECT * FROM tp_attempts ORDER BY id ASC"),
    pool.query("SELECT * FROM tp_mistakes ORDER BY id ASC"),
    pool.query("SELECT * FROM tp_flashcards ORDER BY id ASC"),
    pool.query("SELECT cache_key, explanation_json FROM tp_ai_cache WHERE cache_key NOT LIKE 'chat:%'"),
    pool.query("SELECT * FROM tp_question_reports ORDER BY id ASC"),
  ]);

  const users: StoredUser[] = usersRes.rows.map((r) => ({
    id: Number(r.id),
    email: String(r.email),
    passwordHash: String(r.password_hash),
    fullName: String(r.full_name),
    role: r.role === "ADMIN" ? "ADMIN" : "USER",
    tier: r.tier === "PRO" ? "PRO" : "FREE",
    authProvider: r.auth_provider === "GOOGLE" ? "GOOGLE" : "LOCAL",
    phoneNumber: r.phone_number ? String(r.phone_number) : null,
    phoneVerified: Boolean(r.phone_verified),
    targetScore: Number(r.target_score ?? 650),
    examDate: r.exam_date ? String(r.exam_date) : null,
    streakDays: Number(r.streak_days ?? 0),
    lastStudyDate: r.last_study_date ? String(r.last_study_date) : null,
    lastSprintDate: r.last_sprint_date ? String(r.last_sprint_date) : null,
    hasCompletedPlacement: Boolean(r.has_completed_placement),
    profileCompleted:
      r.role === "ADMIN" || r.auth_provider === "LOCAL" ? true : Boolean(r.profile_completed),
    currentLevel: r.current_level ? String(r.current_level) : null,
    lastActiveAt: r.last_active_at ? new Date(r.last_active_at as string | Date).toISOString() : null,
    createdAt: r.created_at ? new Date(r.created_at as string | Date).toISOString() : null,
    accountStatus: r.account_status === "LOCKED" ? "LOCKED" : "ACTIVE",
    isLoggedIn: Boolean(r.is_logged_in),
    loginCount: Number(r.login_count ?? 0),
    lastLoginAt: r.last_login_at ? new Date(r.last_login_at as string | Date).toISOString() : null,
    lastLogoutAt: r.last_logout_at ? new Date(r.last_logout_at as string | Date).toISOString() : null,
  }));

  const refreshTokens: StoredRefreshToken[] = tokensRes.rows.map((r) => ({
    token: String(r.token),
    userId: Number(r.user_id),
    expiresAt: Number(r.expires_at),
    revoked: Boolean(r.revoked),
  }));

  const otps: StoredOtp[] = phoneOtpsRes.rows.map((r) => ({
    id: Number(r.id),
    userId: Number(r.user_id),
    phoneNumber: String(r.phone_number),
    codeHash: String(r.code_hash),
    expiresAt: Number(r.expires_at),
    attemptCount: Number(r.attempt_count ?? 0),
    isUsed: Boolean(r.is_used),
    createdAt: Number(r.created_at),
  }));

  const emailOtps: StoredEmailOtp[] = emailOtpsRes.rows.map((r) => ({
    id: Number(r.id),
    userId: Number(r.user_id),
    email: String(r.email),
    codeHash: String(r.code_hash),
    expiresAt: Number(r.expires_at),
    attemptCount: Number(r.attempt_count ?? 0),
    isUsed: Boolean(r.is_used),
    createdAt: Number(r.created_at),
  }));

  const exams: StoredExam[] = examsRes.rows.map((r) => r.payload_json as StoredExam);

  const attempts: StoredAttempt[] = attemptsRes.rows.map((r) => {
    const rawAnswers = Array.isArray(r.answers_json) ? (r.answers_json as StoredAnswer[]) : [];
    const answers = new Map<number, StoredAnswer>();
    for (const ans of rawAnswers) {
      answers.set(Number(ans.questionId), {
        questionId: Number(ans.questionId),
        selectedOption: ans.selectedOption ?? null,
        isCorrect: Boolean(ans.isCorrect),
        timeSpentSec: Number(ans.timeSpentSec ?? 0),
        isFlagged: Boolean(ans.isFlagged),
      });
    }
    return {
      id: Number(r.id),
      userId: Number(r.user_id),
      examId: r.exam_id !== null && r.exam_id !== undefined ? Number(r.exam_id) : null,
      mode: r.mode as StoredAttempt["mode"],
      status: r.status as StoredAttempt["status"],
      selectedParts: Array.isArray(r.selected_parts) ? r.selected_parts.map(Number) : [],
      startedAt: new Date(r.started_at as string | Date).toISOString(),
      expiresAt: r.expires_at ? new Date(r.expires_at as string | Date).toISOString() : null,
      submittedAt: r.submitted_at ? new Date(r.submitted_at as string | Date).toISOString() : null,
      listenScore: r.listen_score !== null && r.listen_score !== undefined ? Number(r.listen_score) : null,
      readScore: r.read_score !== null && r.read_score !== undefined ? Number(r.read_score) : null,
      answers,
      placementState: (r.placement_state as StoredAttempt["placementState"]) ?? undefined,
      placementResult: (r.placement_result as PlacementResult | null) ?? undefined,
    };
  });

  const mistakes: StoredMistake[] = mistakesRes.rows.map((r) => ({
    id: Number(r.id),
    userId: Number(r.user_id),
    questionId: Number(r.question_id),
    chosenOption: String(r.chosen_option ?? ""),
    trapType: String(r.trap_type ?? "GENERAL"),
    masteryLevel: Number(r.mastery_level ?? 0),
    nextReviewAt: new Date(r.next_review_at as string | Date).toISOString(),
  }));

  const flashcards: StoredFlashcard[] = flashcardsRes.rows.map((r) => ({
    id: Number(r.id),
    userId: Number(r.user_id),
    word: String(r.word),
    phonetic: String(r.phonetic ?? ""),
    meaning: String(r.meaning),
    contextSentence: String(r.context_sentence ?? ""),
    audioClipUrl: String(r.audio_clip_url ?? ""),
    repetitions: Number(r.repetitions ?? 0),
    intervalDays: Number(r.interval_days ?? 0),
    easeFactor: Number(r.ease_factor ?? 2.5),
    dueAt: new Date(r.due_at as string | Date).toISOString(),
  }));

  const aiCache = new Map<string, AiExplanation>();
  for (const r of aiCacheRes.rows) {
    aiCache.set(String(r.cache_key), r.explanation_json as AiExplanation);
  }

  const reports = reportsRes.rows.map((r) => ({
    id: Number(r.id),
    userId: Number(r.user_id),
    questionId: Number(r.question_id),
    reason: String(r.reason),
    createdAt: new Date(r.created_at as string | Date).toISOString(),
  }));

  return { users, refreshTokens, otps, emailOtps, exams, attempts, mistakes, flashcards, aiCache, reports };
}

export async function dbUpsertUser(u: StoredUser): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_users (
      id, email, password_hash, full_name, role, tier, auth_provider,
      phone_number, phone_verified, target_score, exam_date, streak_days,
      last_study_date, last_sprint_date, has_completed_placement,
      profile_completed, current_level, last_active_at,
      account_status, is_logged_in, login_count, last_login_at, last_logout_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
    ON CONFLICT (email) DO UPDATE SET
      password_hash = EXCLUDED.password_hash,
      full_name = EXCLUDED.full_name,
      role = EXCLUDED.role,
      tier = EXCLUDED.tier,
      auth_provider = EXCLUDED.auth_provider,
      phone_number = EXCLUDED.phone_number,
      phone_verified = EXCLUDED.phone_verified,
      target_score = EXCLUDED.target_score,
      exam_date = EXCLUDED.exam_date,
      streak_days = EXCLUDED.streak_days,
      last_study_date = EXCLUDED.last_study_date,
      last_sprint_date = EXCLUDED.last_sprint_date,
      has_completed_placement = EXCLUDED.has_completed_placement,
      profile_completed = EXCLUDED.profile_completed,
      current_level = EXCLUDED.current_level,
      last_active_at = EXCLUDED.last_active_at,
      account_status = EXCLUDED.account_status,
      is_logged_in = EXCLUDED.is_logged_in,
      login_count = EXCLUDED.login_count,
      last_login_at = EXCLUDED.last_login_at,
      last_logout_at = EXCLUDED.last_logout_at`,
    [
      u.id,
      u.email,
      u.passwordHash,
      u.fullName,
      u.role,
      u.tier,
      u.authProvider,
      u.phoneNumber,
      u.phoneVerified,
      u.targetScore,
      u.examDate,
      u.streakDays,
      u.lastStudyDate,
      u.lastSprintDate,
      u.hasCompletedPlacement,
      u.profileCompleted ?? (u.role === "ADMIN" || u.authProvider === "LOCAL"),
      u.currentLevel ?? null,
      u.lastActiveAt ?? null,
      u.accountStatus ?? "ACTIVE",
      Boolean(u.isLoggedIn),
      Number(u.loginCount ?? 0),
      u.lastLoginAt ?? null,
      u.lastLogoutAt ?? null,
    ],
  );
}

export async function dbInsertRefreshToken(rt: StoredRefreshToken): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_refresh_tokens (token, user_id, expires_at, revoked)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (token) DO UPDATE SET revoked = EXCLUDED.revoked`,
    [rt.token, rt.userId, rt.expiresAt, rt.revoked],
  );
}

export async function dbRevokeRefreshToken(token: string): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(`UPDATE tp_refresh_tokens SET revoked = TRUE WHERE token = $1`, [token]);
}

export async function dbRevokeUserRefreshTokens(userId: number): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(`UPDATE tp_refresh_tokens SET revoked = TRUE WHERE user_id = $1`, [userId]);
}

export async function dbUpsertPhoneOtp(otp: StoredOtp): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_phone_otps (id, user_id, phone_number, code_hash, expires_at, attempt_count, is_used, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (id) DO UPDATE SET
       attempt_count = EXCLUDED.attempt_count,
       is_used = EXCLUDED.is_used`,
    [otp.id, otp.userId, otp.phoneNumber, otp.codeHash, otp.expiresAt, otp.attemptCount, otp.isUsed, otp.createdAt],
  );
}

export async function dbUpsertEmailOtp(otp: StoredEmailOtp): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_email_otps (id, user_id, email, code_hash, expires_at, attempt_count, is_used, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (id) DO UPDATE SET
       attempt_count = EXCLUDED.attempt_count,
       is_used = EXCLUDED.is_used`,
    [otp.id, otp.userId, otp.email, otp.codeHash, otp.expiresAt, otp.attemptCount, otp.isUsed, otp.createdAt],
  );
}

export async function dbSaveExam(exam: StoredExam): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_exams (id, code, title, type, duration_sec, status, payload_json, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::timestamptz)
     ON CONFLICT (code) DO UPDATE SET
       title = EXCLUDED.title,
       type = EXCLUDED.type,
       duration_sec = EXCLUDED.duration_sec,
       status = EXCLUDED.status,
       payload_json = EXCLUDED.payload_json`,
    [exam.id, exam.code, exam.title, exam.type, exam.durationSec, exam.status, JSON.stringify(exam), exam.createdAt],
  );
}

export async function dbDeleteExam(examId: number): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(`DELETE FROM tp_exams WHERE id = $1`, [examId]);
}

export async function dbUpsertAttempt(a: StoredAttempt): Promise<void> {
  await ensureDbSchema();
  const answersArray = Array.from(a.answers.values());
  await getDbPool().query(
    `INSERT INTO tp_attempts (
      id, user_id, exam_id, mode, status, selected_parts, started_at, expires_at,
      submitted_at, listen_score, read_score, answers_json, placement_state, placement_result
    ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::timestamptz,$8::timestamptz,$9::timestamptz,$10,$11,$12::jsonb,$13::jsonb,$14::jsonb)
    ON CONFLICT (id) DO UPDATE SET
      status = EXCLUDED.status,
      submitted_at = EXCLUDED.submitted_at,
      listen_score = EXCLUDED.listen_score,
      read_score = EXCLUDED.read_score,
      answers_json = EXCLUDED.answers_json,
      placement_state = EXCLUDED.placement_state,
      placement_result = EXCLUDED.placement_result`,
    [
      a.id,
      a.userId,
      a.examId,
      a.mode,
      a.status,
      JSON.stringify(a.selectedParts),
      a.startedAt,
      a.expiresAt,
      a.submittedAt,
      a.listenScore,
      a.readScore,
      JSON.stringify(answersArray),
      a.placementState ? JSON.stringify(a.placementState) : null,
      a.placementResult ? JSON.stringify(a.placementResult) : null,
    ],
  );
}

export async function dbUpsertMistake(m: StoredMistake): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_mistakes (id, user_id, question_id, chosen_option, trap_type, mastery_level, next_review_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7::timestamptz)
     ON CONFLICT (user_id, question_id) DO UPDATE SET
       chosen_option = EXCLUDED.chosen_option,
       trap_type = EXCLUDED.trap_type,
       mastery_level = EXCLUDED.mastery_level,
       next_review_at = EXCLUDED.next_review_at`,
    [m.id, m.userId, m.questionId, m.chosenOption, m.trapType, m.masteryLevel, m.nextReviewAt],
  );
}

export async function dbUpsertFlashcard(c: StoredFlashcard): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_flashcards (
      id, user_id, word, phonetic, meaning, context_sentence, audio_clip_url,
      repetitions, interval_days, ease_factor, due_at
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::timestamptz)
    ON CONFLICT (id) DO UPDATE SET
      repetitions = EXCLUDED.repetitions,
      interval_days = EXCLUDED.interval_days,
      ease_factor = EXCLUDED.ease_factor,
      due_at = EXCLUDED.due_at`,
    [
      c.id,
      c.userId,
      c.word,
      c.phonetic,
      c.meaning,
      c.contextSentence,
      c.audioClipUrl,
      c.repetitions,
      c.intervalDays,
      c.easeFactor,
      c.dueAt,
    ],
  );
}

export async function dbDeleteFlashcard(id: number, userId: number): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(`DELETE FROM tp_flashcards WHERE id = $1 AND user_id = $2`, [id, userId]);
}

export async function dbSaveAiCache(key: string, explanation: AiExplanation): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_ai_cache (cache_key, explanation_json)
     VALUES ($1, $2::jsonb)
     ON CONFLICT (cache_key) DO UPDATE SET explanation_json = EXCLUDED.explanation_json`,
    [key, JSON.stringify(explanation)],
  );
}

export interface CachedChatEntry {
  kind: "chat";
  reply: string;
  provider: string;
}

export async function dbGetChatCache(key: string): Promise<CachedChatEntry | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const res = await getDbPool().query(
      "SELECT explanation_json FROM tp_ai_cache WHERE cache_key = $1 LIMIT 1",
      [key],
    );
    const raw = res.rows[0]?.explanation_json as Record<string, unknown> | undefined;
    if (raw && raw.kind === "chat" && typeof raw.reply === "string" && raw.reply.trim()) {
      return {
        kind: "chat",
        reply: raw.reply,
        provider: typeof raw.provider === "string" ? raw.provider : "cache",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function dbSaveChatCache(key: string, reply: string, provider: string): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await getDbPool().query(
      `INSERT INTO tp_ai_cache (cache_key, explanation_json)
       VALUES ($1, $2::jsonb)
       ON CONFLICT (cache_key) DO UPDATE SET explanation_json = EXCLUDED.explanation_json`,
      [key, JSON.stringify({ kind: "chat", reply, provider })],
    );
  } catch {
    // Ignore transient cache write errors so chat never fails
  }
}

export async function dbSaveReport(report: {
  id: number;
  userId: number;
  questionId: number;
  reason: string;
  createdAt: string;
}): Promise<void> {
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_question_reports (id, user_id, question_id, reason, created_at)
     VALUES ($1, $2, $3, $4, $5::timestamptz)
     ON CONFLICT (id) DO NOTHING`,
    [report.id, report.userId, report.questionId, report.reason, report.createdAt],
  );
}

export interface MediaAssetRow {
  objectKey: string;
  publicUrl: string;
  folder: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: number | null;
  createdAt: string;
}

export async function dbSaveMediaAsset(asset: MediaAssetRow): Promise<void> {
  if (!isDatabaseConfigured()) return;
  await ensureDbSchema();
  await getDbPool().query(
    `INSERT INTO tp_media_assets (object_key, public_url, folder, mime_type, size_bytes, uploaded_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::timestamptz)
     ON CONFLICT (object_key) DO UPDATE SET
       public_url = EXCLUDED.public_url,
       mime_type = EXCLUDED.mime_type,
       size_bytes = EXCLUDED.size_bytes`,
    [
      asset.objectKey,
      asset.publicUrl,
      asset.folder,
      asset.mimeType,
      asset.sizeBytes,
      asset.uploadedBy,
      asset.createdAt,
    ],
  );
}

export async function dbListMediaAssets(folder?: string): Promise<MediaAssetRow[]> {
  if (!isDatabaseConfigured()) return [];
  await ensureDbSchema();
  const res = folder
    ? await getDbPool().query(
        `SELECT object_key, public_url, folder, mime_type, size_bytes, uploaded_by, created_at
         FROM tp_media_assets WHERE folder = $1 ORDER BY created_at DESC LIMIT 200`,
        [folder],
      )
    : await getDbPool().query(
        `SELECT object_key, public_url, folder, mime_type, size_bytes, uploaded_by, created_at
         FROM tp_media_assets ORDER BY created_at DESC LIMIT 200`,
      );
  return res.rows.map((r) => ({
    objectKey: String(r.object_key),
    publicUrl: String(r.public_url),
    folder: String(r.folder),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes),
    uploadedBy: r.uploaded_by !== null && r.uploaded_by !== undefined ? Number(r.uploaded_by) : null,
    createdAt: new Date(r.created_at as string | Date).toISOString(),
  }));
}

export async function dbDeleteMediaAsset(objectKey: string): Promise<void> {
  if (!isDatabaseConfigured()) return;
  await ensureDbSchema();
  await getDbPool().query(`DELETE FROM tp_media_assets WHERE object_key = $1`, [objectKey]);
}

export type LeadStatus = "NEW" | "CONTACTED" | "INTERESTED" | "ENROLLED" | "CLOSED";

export interface LeadCrmRow {
  userId: number;
  leadStatus: LeadStatus;
  notes: string;
  updatedAt: string;
}

const VALID_LEAD_STATUSES = new Set<LeadStatus>(["NEW", "CONTACTED", "INTERESTED", "ENROLLED", "CLOSED"]);
const memLeadCrmMap = new Map<number, LeadCrmRow>();

function toValidLeadStatus(raw: unknown): LeadStatus {
  const s = String(raw || "NEW").toUpperCase() as LeadStatus;
  return VALID_LEAD_STATUSES.has(s) ? s : "NEW";
}

export async function dbListLeadCrm(): Promise<Map<number, LeadCrmRow>> {
  if (!isDatabaseConfigured()) return new Map(memLeadCrmMap);
  await ensureDbSchema();
  const res = await getDbPool().query(`SELECT user_id, lead_status, notes, updated_at FROM tp_lead_crm`);
  const map = new Map<number, LeadCrmRow>();
  for (const r of res.rows) {
    const row: LeadCrmRow = {
      userId: Number(r.user_id),
      leadStatus: toValidLeadStatus(r.lead_status),
      notes: String(r.notes || ""),
      updatedAt: new Date(r.updated_at as string | Date).toISOString(),
    };
    map.set(row.userId, row);
  }
  return map;
}

export async function dbUpsertLeadCrm(
  userId: number,
  leadStatus: LeadStatus,
  notes: string,
): Promise<LeadCrmRow> {
  const cleanStatus = toValidLeadStatus(leadStatus);
  const cleanNotes = notes.slice(0, 500);
  const nowIso = new Date().toISOString();
  if (!isDatabaseConfigured()) {
    const row: LeadCrmRow = { userId, leadStatus: cleanStatus, notes: cleanNotes, updatedAt: nowIso };
    memLeadCrmMap.set(userId, row);
    return row;
  }
  await ensureDbSchema();
  const res = await getDbPool().query(
    `INSERT INTO tp_lead_crm (user_id, lead_status, notes, updated_at)
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       lead_status = EXCLUDED.lead_status,
       notes = EXCLUDED.notes,
       updated_at = NOW()
     RETURNING user_id, lead_status, notes, updated_at`,
    [userId, cleanStatus, cleanNotes],
  );
  const r = res.rows[0];
  return {
    userId: Number(r.user_id),
    leadStatus: toValidLeadStatus(r.lead_status),
    notes: String(r.notes || ""),
    updatedAt: new Date(r.updated_at as string | Date).toISOString(),
  };
}

export type DailyUsageField = "aiChatCount" | "aiExplainCount";

export interface DailyUsageRow {
  aiChatCount: number;
  aiExplainCount: number;
}

const gDaily = globalThis as unknown as { __tpDailyUsage?: Map<string, DailyUsageRow> };
const memDailyUsage = gDaily.__tpDailyUsage ?? (gDaily.__tpDailyUsage = new Map<string, DailyUsageRow>());

export async function dbGetUserTierAndRole(
  userId: number,
): Promise<{ tier: string; role: string; accountStatus: string } | null> {
  if (!isDatabaseConfigured()) return null;
  await ensureDbSchema();
  const res = await getDbPool().query(
    `SELECT tier, role, account_status FROM tp_users WHERE id = $1 LIMIT 1`,
    [userId],
  );
  if (!res.rowCount) return null;
  const r = res.rows[0];
  return {
    tier: String(r.tier || "FREE"),
    role: String(r.role || "USER"),
    accountStatus: String(r.account_status || "ACTIVE"),
  };
}

export async function dbGetDailyUsage(userId: number, usageDate: string): Promise<DailyUsageRow> {
  if (!isDatabaseConfigured()) {
    return memDailyUsage.get(`${userId}:${usageDate}`) ?? { aiChatCount: 0, aiExplainCount: 0 };
  }
  await ensureDbSchema();
  const res = await getDbPool().query(
    `SELECT ai_chat_count, ai_explain_count FROM tp_daily_usage WHERE user_id = $1 AND usage_date = $2`,
    [userId, usageDate],
  );
  if (!res.rowCount) return { aiChatCount: 0, aiExplainCount: 0 };
  return {
    aiChatCount: Number(res.rows[0].ai_chat_count || 0),
    aiExplainCount: Number(res.rows[0].ai_explain_count || 0),
  };
}

export async function dbConsumeDailyUsage(
  userId: number,
  usageDate: string,
  field: DailyUsageField,
  limit: number | null,
): Promise<{ allowed: boolean; used: number; limit: number | null }> {
  const key = `${userId}:${usageDate}`;
  if (!isDatabaseConfigured()) {
    const cur = memDailyUsage.get(key) ?? { aiChatCount: 0, aiExplainCount: 0 };
    const currentCount = cur[field];
    if (limit !== null && currentCount >= limit) {
      return { allowed: false, used: currentCount, limit };
    }
    const next = { ...cur, [field]: currentCount + 1 };
    memDailyUsage.set(key, next);
    return { allowed: true, used: next[field], limit };
  }

  await ensureDbSchema();
  const pool = getDbPool();
  const col = field === "aiChatCount" ? "ai_chat_count" : "ai_explain_count";

  await pool.query(
    `INSERT INTO tp_daily_usage (user_id, usage_date, ai_chat_count, ai_explain_count)
     VALUES ($1, $2, 0, 0)
     ON CONFLICT (user_id, usage_date) DO NOTHING`,
    [userId, usageDate],
  );

  if (limit === null) {
    const upd = await pool.query(
      `UPDATE tp_daily_usage
       SET ${col} = ${col} + 1, updated_at = NOW()
       WHERE user_id = $1 AND usage_date = $2
       RETURNING ${col} AS used`,
      [userId, usageDate],
    );
    return { allowed: true, used: Number(upd.rows[0]?.used || 1), limit: null };
  }

  const upd = await pool.query(
    `UPDATE tp_daily_usage
     SET ${col} = ${col} + 1, updated_at = NOW()
     WHERE user_id = $1 AND usage_date = $2 AND ${col} < $3
     RETURNING ${col} AS used`,
    [userId, usageDate, limit],
  );
  if (upd.rowCount && upd.rowCount > 0) {
    return { allowed: true, used: Number(upd.rows[0].used), limit };
  }

  const cur = await pool.query(
    `SELECT ${col} AS used FROM tp_daily_usage WHERE user_id = $1 AND usage_date = $2`,
    [userId, usageDate],
  );
  return { allowed: false, used: Number(cur.rows[0]?.used ?? limit), limit };
}
