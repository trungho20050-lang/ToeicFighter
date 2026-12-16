import exam01 from "./data/exam-01-mini-7parts.json";
import exam02 from "./data/exam-02-business-full.json";
import { createRefreshTokenValue, hashSecret, signAccessToken, verifyAccessToken } from "./crypto";
import { isDatabaseConfigured } from "./db/client";
import {
  dbDeleteExam,
  dbDeleteFlashcard,
  dbInsertRefreshToken,
  dbLoadSnapshot,
  dbNextId,
  dbRevokeRefreshToken,
  dbRevokeUserRefreshTokens,
  dbSaveAiCache,
  dbSaveExam,
  dbSaveReport,
  dbSeedDefaults,
  dbUpsertAttempt,
  dbUpsertEmailOtp,
  dbUpsertFlashcard,
  dbUpsertMistake,
  dbUpsertPhoneOtp,
  dbUpsertUser,
} from "./db/repo";
import type { AiExplanation, AuthResult, PlacementResult, TranscriptLine, User } from "@/types/toeic";

export interface StoredUser {
  id: number;
  email: string;
  passwordHash: string;
  fullName: string;
  role: "USER" | "ADMIN";
  tier: "FREE" | "PRO";
  authProvider: "LOCAL" | "GOOGLE";
  phoneNumber: string | null;
  phoneVerified: boolean;
  targetScore: number;
  examDate: string | null;
  streakDays: number;
  lastStudyDate: string | null;
  lastSprintDate: string | null;
  hasCompletedPlacement: boolean;
  profileCompleted: boolean;
  currentLevel: string | null;
  lastActiveAt: string | null;
  createdAt: string | null;
  accountStatus: "ACTIVE" | "LOCKED";
  isLoggedIn: boolean;
  loginCount: number;
  lastLoginAt: string | null;
  lastLogoutAt: string | null;
}

export interface StoredRefreshToken {
  token: string;
  userId: number;
  expiresAt: number;
  revoked: boolean;
}

export interface StoredOtp {
  id: number;
  userId: number;
  phoneNumber: string;
  codeHash: string;
  expiresAt: number;
  attemptCount: number;
  isUsed: boolean;
  createdAt: number;
}

export interface StoredEmailOtp {
  id: number;
  userId: number;
  email: string;
  codeHash: string;
  expiresAt: number;
  attemptCount: number;
  isUsed: boolean;
  createdAt: number;
}

export interface StoredQuestion {
  id: number;
  examId: number;
  groupId: number;
  partNumber: number;
  orderNo: number;
  content: string;
  options: string[];
  correctOption: string;
  skillTag: string;
  trapTags: string[];
  targetBand: string;
  difficultyLevel: number;
  translationVi: string;
  explanationBase: string;
}

export interface StoredGroup {
  id: number;
  partNumber: number;
  key: string;
  passageHtml: string | null;
  imageUrl: string | null;
  imageUrls: string[];
  audioUrl: string | null;
  accent: string | null;
  transcript: TranscriptLine[];
  questions: StoredQuestion[];
}

export interface StoredPart {
  partNumber: number;
  instruction: string;
  groups: StoredGroup[];
}

export interface StoredExam {
  id: number;
  code: string;
  title: string;
  type: string;
  isPro?: boolean;
  durationSec: number;
  status: string;
  createdAt: string;
  parts: StoredPart[];
}

export interface StoredAnswer {
  questionId: number;
  selectedOption: string | null;
  isCorrect: boolean;
  timeSpentSec: number;
  isFlagged: boolean;
}

export interface StoredAttempt {
  id: number;
  userId: number;
  examId: number | null;
  mode: "EXAM" | "PRACTICE" | "PLACEMENT";
  status: "IN_PROGRESS" | "SUBMITTED";
  selectedParts: number[];
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
  listenScore: number | null;
  readScore: number | null;
  answers: Map<number, StoredAnswer>;
  placementState?: {
    theta: number;
    targetDifficulty: number;
    plan: number[];
    asked: number[];
    currentQuestionId: number | null;
  };
  placementResult?: PlacementResult;
}

export interface StoredMistake {
  id: number;
  userId: number;
  questionId: number;
  chosenOption: string;
  trapType: string;
  masteryLevel: number;
  nextReviewAt: string;
}

export interface StoredFlashcard {
  id: number;
  userId: number;
  word: string;
  phonetic: string;
  meaning: string;
  contextSentence: string;
  audioClipUrl: string;
  repetitions: number;
  intervalDays: number;
  easeFactor: number;
  dueAt: string;
}

export interface RawExamJson {
  code: string;
  title: string;
  type?: string;
  isPro?: boolean;
  durationSec?: number;
  parts: {
    partNumber: number;
    instruction: string;
    groups: {
      key: string;
      passageHtml?: string | null;
      imageFile?: string | null;
      imageFiles?: string[] | null;
      audioFile?: string | null;
      accent?: string | null;
      transcript?: TranscriptLine[] | null;
      questions: {
        orderNo: number;
        content: string;
        options: string[];
        correctOption: string;
        skillTag?: string;
        trapTags?: string[];
        targetBand?: string;
        difficultyLevel?: number;
        translationVi?: string;
        explanationBase?: string;
      }[];
    }[];
  }[];
}

export interface StoreState {
  seq: number;
  users: StoredUser[];
  refreshTokens: StoredRefreshToken[];
  otps: StoredOtp[];
  emailOtps: StoredEmailOtp[];
  exams: StoredExam[];
  questionsById: Map<number, { question: StoredQuestion; group: StoredGroup; exam: StoredExam }>;
  attempts: StoredAttempt[];
  mistakes: StoredMistake[];
  flashcards: StoredFlashcard[];
  aiCache: Map<string, AiExplanation>;
  reports: { id?: number; userId: number; questionId: number; reason: string; createdAt: string }[];
}

const VN_TZ_OFFSET_MS = 7 * 60 * 60 * 1000;

export function getVietnamDateKey(offsetDays = 0): string {
  return new Date(Date.now() + VN_TZ_OFFSET_MS + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

export function getStreakSummary(u: Pick<StoredUser, "streakDays" | "lastStudyDate">): {
  streakDays: number;
  studiedToday: boolean;
  streakAtRisk: boolean;
} {
  const today = getVietnamDateKey(0);
  const yesterday = getVietnamDateKey(-1);
  const studiedToday = u.lastStudyDate === today;
  const keptAlive = studiedToday || u.lastStudyDate === yesterday;
  const streakDays = keptAlive ? Math.max(0, Number(u.streakDays || 0)) : 0;
  const streakAtRisk = !studiedToday && u.lastStudyDate === yesterday && streakDays > 0;
  return { streakDays, studiedToday, streakAtRisk };
}

export function toUserDto(u: StoredUser): User {
  const streak = getStreakSummary(u);
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    tier: u.tier,
    targetScore: u.targetScore,
    examDate: u.examDate,
    streakDays: streak.streakDays,
    studiedToday: streak.studiedToday,
    streakAtRisk: streak.streakAtRisk,
    lastStudyDate: u.lastStudyDate,
    hasCompletedPlacement: u.hasCompletedPlacement,
    authProvider: u.authProvider,
    phoneNumber: u.phoneNumber,
    phoneVerified: u.phoneVerified,
    profileCompleted: u.profileCompleted,
    currentLevel: u.currentLevel,
    lastActiveAt: u.lastActiveAt,
    createdAt: u.createdAt,
    accountStatus: u.accountStatus,
    isLoggedIn: u.isLoggedIn,
    loginCount: u.loginCount,
    lastLoginAt: u.lastLoginAt,
    lastLogoutAt: u.lastLogoutAt,
  };
}

function toSafeMediaPath(rawPath: string | null | undefined): string | null {
  if (!rawPath || typeof rawPath !== "string") return null;
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.includes("..")) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/api/media/")) return trimmed;
  if (trimmed.startsWith("/media/")) return trimmed;
  return `/media/${trimmed.replace(/^\/+/, "")}`;
}

function toSafeAudioUrl(rawAudio: string | null | undefined): string | null {
  if (!rawAudio || typeof rawAudio !== "string") return null;
  const trimmed = rawAudio.trim();
  if (!trimmed || trimmed.includes("..")) return null;
  // External Cloudflare R2 / CDN URLs or signed R2 proxy routes play directly
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/api/media/")) return trimmed;
  // Built-in local .wav stubs do not ship inside Vercel frontend/public; keep null so Web Speech plays smoothly
  return null;
}

export function importExamIntoStore(
  s: StoreState,
  raw: RawExamJson,
  options?: { startSeq?: number },
): StoredExam {
  let localSeq = options?.startSeq ?? s.seq;
  const alloc = () => {
    localSeq += 1;
    if (!options?.startSeq) s.seq = localSeq;
    return localSeq;
  };
  const examId = alloc();
  const examType = (raw.type || "MINI").toUpperCase();
  const exam: StoredExam = {
    id: examId,
    code: raw.code.trim(),
    title: raw.title.trim(),
    type: examType,
    isPro: typeof raw.isPro === "boolean" ? raw.isPro : examType === "FULL",
    durationSec: raw.durationSec && raw.durationSec > 0 ? raw.durationSec : 2700,
    status: "PUBLISHED",
    createdAt: new Date().toISOString(),
    parts: [],
  };

  for (const p of [...raw.parts].sort((a, b) => a.partNumber - b.partNumber)) {
    const groups: StoredGroup[] = [];
    for (const g of p.groups) {
      const extraImages = Array.isArray(g.imageFiles)
        ? g.imageFiles.map((x) => toSafeMediaPath(x)).filter((x): x is string => Boolean(x))
        : [];
      const primaryImage = toSafeMediaPath(g.imageFile) ?? extraImages[0] ?? null;
      const mergedImages = primaryImage
        ? [primaryImage, ...extraImages.filter((u) => u !== primaryImage)]
        : extraImages;

      const groupId = alloc();
      const group: StoredGroup = {
        id: groupId,
        partNumber: p.partNumber,
        key: g.key,
        passageHtml: g.passageHtml ?? null,
        imageUrl: primaryImage,
        imageUrls: mergedImages,
        audioUrl: toSafeAudioUrl(g.audioFile),
        accent: g.accent ?? null,
        transcript: g.transcript ?? [],
        questions: [],
      };
      for (const q of [...g.questions].sort((a, b) => a.orderNo - b.orderNo)) {
        const qId = alloc();
        const sq: StoredQuestion = {
          id: qId,
          examId,
          groupId,
          partNumber: p.partNumber,
          orderNo: q.orderNo,
          content: q.content,
          options: q.options,
          correctOption: q.correctOption.trim().toUpperCase(),
          skillTag: q.skillTag || "",
          trapTags: q.trapTags || [],
          targetBand: q.targetBand || "650",
          difficultyLevel: q.difficultyLevel || 3,
          translationVi: q.translationVi || "",
          explanationBase: q.explanationBase || "",
        };
        group.questions.push(sq);
        s.questionsById.set(qId, { question: sq, group, exam });
      }
      groups.push(group);
    }
    exam.parts.push({ partNumber: p.partNumber, instruction: p.instruction, groups });
  }
  s.exams.push(exam);
  return exam;
}

const DEFAULT_ADMIN_EMAILS = ["trungho20050@gmail.com"];

export function isAdminEmail(email: string | null | undefined): boolean {
  const normalized = (email || "").trim().toLowerCase();
  if (!normalized) return false;
  const envList = `${process.env.ADMIN_EMAIL || ""},${process.env.ADMIN_EMAILS || ""}`
    .split(",")
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
  return DEFAULT_ADMIN_EMAILS.includes(normalized) || envList.includes(normalized);
}

function createSeedAdminUser(seqStart: number): StoredUser | null {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) return null;
  return {
    id: seqStart,
    email: adminEmail,
    passwordHash: hashSecret(adminPassword),
    fullName: "Quản trị viên",
    role: "ADMIN",
    tier: "PRO",
    authProvider: "LOCAL",
    phoneNumber: null,
    phoneVerified: false,
    targetScore: 900,
    examDate: null,
    streakDays: 0,
    lastStudyDate: null,
    lastSprintDate: null,
    hasCompletedPlacement: true,
    profileCompleted: true,
    currentLevel: "900+",
    lastActiveAt: null,
    createdAt: new Date().toISOString(),
    accountStatus: "ACTIVE",
    isLoggedIn: false,
    loginCount: 0,
    lastLoginAt: null,
    lastLogoutAt: null,
  };
}

function createInitialStore(): StoreState {
  const s: StoreState = {
    seq: 100,
    users: [],
    refreshTokens: [],
    otps: [],
    emailOtps: [],
    exams: [],
    questionsById: new Map(),
    attempts: [],
    mistakes: [],
    flashcards: [],
    aiCache: new Map(),
    reports: [],
  };

  const admin = createSeedAdminUser(++s.seq);
  if (admin) s.users.push(admin);

  importExamIntoStore(s, exam01 as unknown as RawExamJson);
  importExamIntoStore(s, exam02 as unknown as RawExamJson);
  return s;
}

function indexExams(exams: StoredExam[]): StoreState["questionsById"] {
  const map: StoreState["questionsById"] = new Map();
  for (const exam of exams) {
    for (const part of exam.parts) {
      for (const group of part.groups) {
        if (!Array.isArray(group.imageUrls)) {
          group.imageUrls = group.imageUrl ? [group.imageUrl] : [];
        }
        for (const question of group.questions) {
          map.set(question.id, { question, group, exam });
        }
      }
    }
  }
  return map;
}

const g = globalThis as typeof globalThis & {
  __toeicPulseStore?: StoreState;
  __toeicPulseDbSeeded?: Promise<void>;
};

export function getStore(): StoreState {
  if (!g.__toeicPulseStore) g.__toeicPulseStore = createInitialStore();
  return g.__toeicPulseStore;
}

async function ensureDbSeeded(): Promise<void> {
  if (!g.__toeicPulseDbSeeded) {
    const seedState: StoreState = {
      seq: 200,
      users: [],
      refreshTokens: [],
      otps: [],
      emailOtps: [],
      exams: [],
      questionsById: new Map(),
      attempts: [],
      mistakes: [],
      flashcards: [],
      aiCache: new Map(),
      reports: [],
    };
    const admin = createSeedAdminUser(++seedState.seq);
    const e1 = importExamIntoStore(seedState, exam01 as unknown as RawExamJson);
    const e2 = importExamIntoStore(seedState, exam02 as unknown as RawExamJson);

    g.__toeicPulseDbSeeded = dbSeedDefaults({
      adminUser: admin,
      seedExams: [e1, e2],
    }).catch((err) => {
      g.__toeicPulseDbSeeded = undefined;
      throw err;
    });
  }
  return g.__toeicPulseDbSeeded;
}

/**
 * Primary production store accessor:
 * - When DATABASE_URL is configured, loads a fresh, consistent snapshot from PostgreSQL.
 * - Otherwise falls back cleanly to in-memory StoreState.
 */
export async function getStoreAsync(): Promise<StoreState> {
  if (!isDatabaseConfigured()) {
    return getStore();
  }
  await ensureDbSeeded();
  const snap = await dbLoadSnapshot();
  for (const u of snap.users) {
    if (u.authProvider === "GOOGLE" && isAdminEmail(u.email) && (u.role !== "ADMIN" || u.tier !== "PRO" || !u.profileCompleted)) {
      u.role = "ADMIN";
      u.tier = "PRO";
      u.profileCompleted = true;
      await dbUpsertUser(u);
    }
  }
  return {
    seq: 10_000,
    users: snap.users,
    refreshTokens: snap.refreshTokens,
    otps: snap.otps,
    emailOtps: snap.emailOtps,
    exams: snap.exams,
    questionsById: indexExams(snap.exams),
    attempts: snap.attempts,
    mistakes: snap.mistakes,
    flashcards: snap.flashcards,
    aiCache: snap.aiCache,
    reports: snap.reports,
  };
}

export async function nextIdAsync(s: StoreState): Promise<number> {
  if (isDatabaseConfigured()) {
    return dbNextId();
  }
  return ++s.seq;
}

export function issueSession(s: StoreState, user: StoredUser): AuthResult {
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  const refreshToken = createRefreshTokenValue();
  s.refreshTokens.push({ token: refreshToken, userId: user.id, expiresAt: Date.now() + 30 * 86400_000, revoked: false });
  return { accessToken, refreshToken, user: toUserDto(user) };
}

export async function issueSessionAsync(s: StoreState, user: StoredUser): Promise<AuthResult> {
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  const refreshToken = createRefreshTokenValue();
  const rt: StoredRefreshToken = {
    token: refreshToken,
    userId: user.id,
    expiresAt: Date.now() + 30 * 86400_000,
    revoked: false,
  };
  s.refreshTokens.push(rt);
  if (isDatabaseConfigured()) {
    await dbInsertRefreshToken(rt);
  }
  return { accessToken, refreshToken, user: toUserDto(user) };
}

export function getAuthUser(req: Request): StoredUser | null {
  const hdr = req.headers.get("authorization");
  if (!hdr?.startsWith("Bearer ")) return null;
  const claims = verifyAccessToken(hdr.slice(7).trim());
  if (!claims) return null;
  const u = getStore().users.find((x) => x.id === claims.sub) ?? null;
  if (!u || u.accountStatus === "LOCKED") return null;
  return u;
}

export function getAuthUserFromStore(req: Request, s: StoreState): StoredUser | null {
  const hdr = req.headers.get("authorization");
  if (!hdr?.startsWith("Bearer ")) return null;
  const claims = verifyAccessToken(hdr.slice(7).trim());
  if (!claims) return null;
  const u = s.users.find((x) => x.id === claims.sub) ?? null;
  if (!u || u.accountStatus === "LOCKED") return null;
  return u;
}

export async function getAuthUserAsync(req: Request, existingStore?: StoreState): Promise<StoredUser | null> {
  const s = existingStore ?? (await getStoreAsync());
  return getAuthUserFromStore(req, s);
}

export function recordUserLogin(u: StoredUser): void {
  const nowIso = new Date().toISOString();
  u.isLoggedIn = true;
  u.loginCount = Math.max(0, Number(u.loginCount || 0)) + 1;
  u.lastLoginAt = nowIso;
  u.lastActiveAt = nowIso;
}

export function touchUserActivity(u: StoredUser): boolean {
  const nowMs = Date.now();
  const prevMs = u.lastActiveAt ? Date.parse(u.lastActiveAt) : 0;
  let changed = false;
  if (!u.isLoggedIn) {
    u.isLoggedIn = true;
    changed = true;
  }
  if (!prevMs || Number.isNaN(prevMs) || nowMs - prevMs >= 5 * 60_000) {
    u.lastActiveAt = new Date(nowMs).toISOString();
    changed = true;
  }
  return changed;
}

export function updateStreak(u: StoredUser): { changed: boolean; streakDays: number } {
  touchUserActivity(u);
  const today = getVietnamDateKey(0);
  if (u.lastStudyDate === today) {
    if (u.streakDays < 1) {
      u.streakDays = 1;
      return { changed: true, streakDays: 1 };
    }
    return { changed: false, streakDays: u.streakDays };
  }
  const yesterday = getVietnamDateKey(-1);
  const prevEffective = u.lastStudyDate === yesterday ? Math.max(1, u.streakDays) : 0;
  u.streakDays = prevEffective + 1;
  u.lastStudyDate = today;
  return { changed: true, streakDays: u.streakDays };
}

// ---------- Write-through persistence wrappers ----------
export async function persistUser(u: StoredUser): Promise<void> {
  if (isDatabaseConfigured()) await dbUpsertUser(u);
}

export async function persistPhoneOtp(otp: StoredOtp): Promise<void> {
  if (isDatabaseConfigured()) await dbUpsertPhoneOtp(otp);
}

export async function persistEmailOtp(otp: StoredEmailOtp): Promise<void> {
  if (isDatabaseConfigured()) await dbUpsertEmailOtp(otp);
}

export async function persistAttempt(a: StoredAttempt): Promise<void> {
  if (isDatabaseConfigured()) await dbUpsertAttempt(a);
}

export async function persistMistake(m: StoredMistake): Promise<void> {
  if (isDatabaseConfigured()) await dbUpsertMistake(m);
}

export async function persistFlashcard(c: StoredFlashcard): Promise<void> {
  if (isDatabaseConfigured()) await dbUpsertFlashcard(c);
}

export async function removeFlashcard(id: number, userId: number): Promise<void> {
  if (isDatabaseConfigured()) await dbDeleteFlashcard(id, userId);
}

export async function persistAiCache(key: string, explanation: AiExplanation): Promise<void> {
  if (isDatabaseConfigured()) await dbSaveAiCache(key, explanation);
}

export async function persistExam(exam: StoredExam): Promise<void> {
  if (isDatabaseConfigured()) await dbSaveExam(exam);
}

export async function removeExam(examId: number): Promise<void> {
  if (isDatabaseConfigured()) await dbDeleteExam(examId);
}

export async function persistReport(report: {
  id: number;
  userId: number;
  questionId: number;
  reason: string;
  createdAt: string;
}): Promise<void> {
  if (isDatabaseConfigured()) await dbSaveReport(report);
}

export async function revokeRefreshToken(token: string): Promise<void> {
  if (isDatabaseConfigured()) await dbRevokeRefreshToken(token);
}

export async function revokeUserRefreshTokens(userId: number): Promise<void> {
  if (isDatabaseConfigured()) await dbRevokeUserRefreshTokens(userId);
}
