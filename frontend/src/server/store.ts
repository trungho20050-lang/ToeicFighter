import exam01 from "./data/exam-01-mini-7parts.json";
import exam02 from "./data/exam-02-business-full.json";
import { createRefreshTokenValue, hashSecret, signAccessToken, verifyAccessToken } from "./crypto";
import { calcListening, calcReading, TRAP_NAMES_VI } from "./domain";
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
      const groupId = ++s.seq;
      const group: StoredGroup = {
        id: groupId,
        partNumber: p.partNumber,
        key: g.key,
        passageHtml: g.passageHtml ?? null,
        imageUrl: g.imageFile ? `/media/${g.imageFile.replace(/^\/+/, "")}` : null,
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
    exams: [],
    questionsById: new Map(),
    attempts: [],
    mistakes: [],
    flashcards: [],
    aiCache: new Map(),
    reports: [],
  };

  const demo: StoredUser = {
    id: ++s.seq,
    email: "demo@toeicpulse.vn",
    passwordHash: hashSecret("ToeicPulse123!"),
    fullName: "Học viên Demo",
    role: "USER",
    tier: "PRO",
    authProvider: "LOCAL",
    phoneNumber: null,
    phoneVerified: false,
    targetScore: 750,
    examDate: new Date(Date.now() + 60 * 86400_000).toISOString(),
    streakDays: 4,
    lastStudyDate: new Date(Date.now() - 86400_000).toISOString().slice(0, 10),
    lastSprintDate: null,
    hasCompletedPlacement: true,
  };
  const admin: StoredUser = {
    id: ++s.seq,
    email: "admin@toeicpulse.vn",
    passwordHash: hashSecret("AdminPulse123!"),
    fullName: "Quản trị viên",
    role: "ADMIN",
    tier: "PRO",
    authProvider: "LOCAL",
    phoneNumber: null,
    phoneVerified: false,
    targetScore: 900,
    examDate: null,
    streakDays: 1,
    lastStudyDate: null,
    lastSprintDate: null,
    hasCompletedPlacement: true,
  };
  s.users.push(demo, admin);

  const e1 = importExamIntoStore(s, exam01 as unknown as RawExamJson);
  importExamIntoStore(s, exam02 as unknown as RawExamJson);

  // Seed 1 completed attempt + due mistakes + 5 flashcards for demo user
  const allQs = e1.parts.flatMap((p) => p.groups.flatMap((g) => g.questions));
  const answers = new Map<number, StoredAnswer>();
  let lc = 0, lt = 0, rc = 0, rt = 0;
  allQs.forEach((q, idx) => {
    const wrong = (idx + 1) % 3 === 0;
    const correctIdx = q.correctOption.charCodeAt(0) - 65;
    const sel = wrong ? String.fromCharCode(65 + ((correctIdx + 1) % q.options.length)) : q.correctOption;
    const isCorrect = sel === q.correctOption;
    if (q.partNumber <= 4) { lt++; if (isCorrect) lc++; } else { rt++; if (isCorrect) rc++; }
    const timeSpentSec = q.partNumber === 5 ? 34 : q.partNumber === 7 ? 72 : 20;
    answers.set(q.id, { questionId: q.id, selectedOption: sel, isCorrect, timeSpentSec, isFlagged: idx % 11 === 0 });
    if (!isCorrect) {
      const trap = q.trapTags[0] || q.skillTag || "GENERAL";
      s.mistakes.push({
        id: ++s.seq,
        userId: demo.id,
        questionId: q.id,
        chosenOption: sel,
        trapType: TRAP_NAMES_VI[trap] ? trap : "GENERAL",
        masteryLevel: 0,
        nextReviewAt: new Date(Date.now() - 3600_000).toISOString(),
      });
    }
  });
  s.attempts.push({
    id: ++s.seq,
    userId: demo.id,
    examId: e1.id,
    mode: "EXAM",
    status: "SUBMITTED",
    selectedParts: [1, 2, 3, 4, 5, 6, 7],
    startedAt: new Date(Date.now() - 2 * 86400_000 - 2700_000).toISOString(),
    expiresAt: null,
    submittedAt: new Date(Date.now() - 2 * 86400_000).toISOString(),
    listenScore: calcListening(lc, lt),
    readScore: calcReading(rc, rt),
    answers,
  });

  const seedCards: [string, string, string, string][] = [
    ["invoice", "/ˈɪnvɔɪs/", "hóa đơn", "Please send the invoice to the finance department by Friday."],
    ["shipment", "/ˈʃɪpmənt/", "lô hàng", "The shipment will arrive at the warehouse on Monday."],
    ["reimburse", "/ˌriːɪmˈbɜːrs/", "hoàn tiền, hoàn trả", "The company will reimburse all travel expenses."],
    ["postpone", "/pəʊstˈpəʊn/", "hoãn lại", "The board decided to postpone the meeting until next week."],
    ["candidate", "/ˈkændɪdət/", "ứng viên", "Each candidate must submit a résumé before the interview."],
  ];
  for (const [word, phonetic, meaning, contextSentence] of seedCards) {
    s.flashcards.push({
      id: ++s.seq,
      userId: demo.id,
      word,
      phonetic,
      meaning,
      contextSentence,
      audioClipUrl: "",
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      dueAt: new Date(Date.now() - 7200_000).toISOString(),
    });
  }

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
