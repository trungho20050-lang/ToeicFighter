import exam01 from "./data/exam-01-mini-7parts.json";
import exam02 from "./data/exam-02-business-full.json";
import { createRefreshTokenValue, hashSecret, signAccessToken, verifyAccessToken } from "./crypto";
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
}

export interface StoredRefreshToken {
  token: string;
  userId: number;
  expiresAt: number;
  revoked: boolean;
}

export interface StoredOtp {
  userId: number;
  phoneNumber: string;
  codeHash: string;
  expiresAt: number;
  attemptCount: number;
  isUsed: boolean;
  createdAt: number;
}

export interface StoredEmailOtp {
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
  reports: { userId: number; questionId: number; reason: string; createdAt: string }[];
}

export function toUserDto(u: StoredUser): User {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    tier: u.tier,
    targetScore: u.targetScore,
    examDate: u.examDate,
    streakDays: u.streakDays,
    hasCompletedPlacement: u.hasCompletedPlacement,
    authProvider: u.authProvider,
    phoneNumber: u.phoneNumber,
    phoneVerified: u.phoneVerified,
  };
}

export function importExamIntoStore(s: StoreState, raw: RawExamJson): StoredExam {
  const examId = ++s.seq;
  const exam: StoredExam = {
    id: examId,
    code: raw.code.trim(),
    title: raw.title.trim(),
    type: (raw.type || "MINI").toUpperCase(),
    durationSec: raw.durationSec && raw.durationSec > 0 ? raw.durationSec : 2700,
    status: "PUBLISHED",
    createdAt: new Date().toISOString(),
    parts: [],
  };

  for (const p of [...raw.parts].sort((a, b) => a.partNumber - b.partNumber)) {
    const groups: StoredGroup[] = [];
    for (const g of p.groups) {
      const toSafeMediaPath = (rawPath: string | null | undefined): string | null => {
        if (!rawPath || typeof rawPath !== "string") return null;
        const trimmed = rawPath.trim();
        if (!trimmed || trimmed.includes("..")) return null;
        if (trimmed.startsWith("/media/")) return trimmed;
        return `/media/${trimmed.replace(/^\/+/, "")}`;
      };
      const extraImages = Array.isArray(g.imageFiles)
        ? g.imageFiles.map((x) => toSafeMediaPath(x)).filter((x): x is string => Boolean(x))
        : [];
      const primaryImage = toSafeMediaPath(g.imageFile) ?? extraImages[0] ?? null;
      const mergedImages = primaryImage
        ? [primaryImage, ...extraImages.filter((u) => u !== primaryImage)]
        : extraImages;

      const groupId = ++s.seq;
      const group: StoredGroup = {
        id: groupId,
        partNumber: p.partNumber,
        key: g.key,
        passageHtml: g.passageHtml ?? null,
        imageUrl: primaryImage,
        imageUrls: mergedImages,
        audioUrl: null, // Web Speech API fallback plays transcript seamlessly on Vercel
        accent: g.accent ?? null,
        transcript: g.transcript ?? [],
        questions: [],
      };
      for (const q of [...g.questions].sort((a, b) => a.orderNo - b.orderNo)) {
        const qId = ++s.seq;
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

  // Optional admin bootstrap via environment variables
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    s.users.push({
      id: ++s.seq,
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
    });
  }

  importExamIntoStore(s, exam01 as unknown as RawExamJson);
  importExamIntoStore(s, exam02 as unknown as RawExamJson);
  return s;
}

const g = globalThis as typeof globalThis & { __toeicPulseStore?: StoreState };
export function getStore(): StoreState {
  if (!g.__toeicPulseStore) g.__toeicPulseStore = createInitialStore();
  return g.__toeicPulseStore;
}

export function issueSession(s: StoreState, user: StoredUser): AuthResult {
  const accessToken = signAccessToken({ sub: user.id, email: user.email, role: user.role });
  const refreshToken = createRefreshTokenValue();
  s.refreshTokens.push({ token: refreshToken, userId: user.id, expiresAt: Date.now() + 7 * 86400_000, revoked: false });
  return { accessToken, refreshToken, user: toUserDto(user) };
}

export function getAuthUser(req: Request): StoredUser | null {
  const hdr = req.headers.get("authorization");
  if (!hdr?.startsWith("Bearer ")) return null;
  const claims = verifyAccessToken(hdr.slice(7).trim());
  if (!claims) return null;
  return getStore().users.find((u) => u.id === claims.sub) ?? null;
}

export function updateStreak(u: StoredUser) {
  const today = new Date().toISOString().slice(0, 10);
  if (u.lastStudyDate === today) return;
  const yesterday = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
  u.streakDays = u.lastStudyDate === yesterday ? u.streakDays + 1 : 1;
  u.lastStudyDate = today;
}
