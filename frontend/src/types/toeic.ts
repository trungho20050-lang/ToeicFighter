export type Id = string | number;
export type Role = "USER" | "ADMIN";
export interface User {
  id: Id; email: string; fullName: string; role: Role; tier: string;
  targetScore: number | null; examDate: string | null; streakDays: number;
  studiedToday?: boolean;
  streakAtRisk?: boolean;
  lastStudyDate?: string | null;
  hasCompletedPlacement: boolean;
  authProvider?: "LOCAL" | "GOOGLE";
  phoneNumber?: string | null;
  phoneVerified?: boolean;
  profileCompleted?: boolean;
  currentLevel?: string | null;
  lastActiveAt?: string | null;
  createdAt?: string | null;
  accountStatus?: "ACTIVE" | "LOCKED";
  isLoggedIn?: boolean;
  loginCount?: number;
  lastLoginAt?: string | null;
  lastLogoutAt?: string | null;
}
export type AdminUserActivityStatus = "ONLINE" | "ACTIVE_TODAY" | "RECENT" | "INACTIVE";
export interface AdminUserItem {
  userId: number;
  fullName: string;
  email: string;
  role: Role;
  tier: "FREE" | "PRO";
  authProvider: "LOCAL" | "GOOGLE";
  accountStatus: "ACTIVE" | "LOCKED";
  isLoggedIn: boolean;
  loginCount: number;
  activeSessionsCount: number;
  lastLoginAt: string | null;
  lastLogoutAt: string | null;
  profileCompleted: boolean;
  phoneNumber: string | null;
  phoneLocal: string | null;
  phoneVerified: boolean;
  currentLevel: string | null;
  targetScore: number | null;
  examDate: string | null;
  activityStatus: AdminUserActivityStatus;
  lastActiveAt: string | null;
  lastStudyDate: string | null;
  createdAt: string | null;
  streakDays: number;
  studiedToday: boolean;
  dailySprintDoneToday: boolean;
  quickTestScore: number | null;
  quickTestListen: number | null;
  quickTestRead: number | null;
  quickTestBand: string | null;
  completedExamsCount: number;
  latestExamScore: number | null;
  flashcardsTotal: number;
  flashcardsMastered: number;
  mistakesTotal: number;
  mistakesMastered: number;
  progressPercent: number;
  progressStage: string;
}
export interface AdminUsersResponse {
  summary: {
    totalUsers: number;
    onlineNow: number;
    loggedInNow: number;
    activeToday: number;
    completedQuickTest: number;
    proUsers: number;
    lockedUsers: number;
  };
  items: AdminUserItem[];
}
export interface SendOtpResult {
  maskedPhone: string;
  expiresInSec: number;
  cooldownSec: number;
  channel: "SMS" | "EMAIL_FALLBACK";
  deliveryTarget: string;
  provider: string;
}
export type LeadStatus = "NEW" | "CONTACTED" | "INTERESTED" | "ENROLLED" | "CLOSED";
export interface AdminLead {
  userId: number;
  fullName: string;
  email: string;
  authProvider: "LOCAL" | "GOOGLE";
  phoneNumber: string | null;
  phoneLocal: string | null;
  phoneVerified: boolean;
  targetScore: number | null;
  quickTestScore: number | null;
  quickTestBand: string | null;
  topWeakPart: string | null;
  latestExamScore: number | null;
  attemptsCount: number;
  leadStatus: LeadStatus;
  notes: string;
  updatedAt: string | null;
}
export interface AdminLeadsResponse {
  summary: {
    totalLeads: number;
    verifiedPhones: number;
    completedQuickTest: number;
    enrolledCount: number;
  };
  otpChannel: string;
  items: AdminLead[];
}
export interface AuthResult { accessToken: string; refreshToken: string; user: User }

export interface ExamSummary {
  id: Id; code: string; title: string; type: string; isPro?: boolean; totalQuestions: number;
  durationSec: number; partCounts: Record<string, number>;
}
export type Mode = "EXAM" | "PRACTICE";
export interface AnswerState {
  questionId: Id; selectedOption: string | null; timeSpentSec: number; isFlagged: boolean;
}
export interface Question {
  id: Id; orderNo: number; partNumber: number; content: string; options: string[];
}
export interface Group {
  id: Id; passageHtml: string | null; imageUrl: string | null; imageUrls?: string[] | null; audioUrl: string | null;
  accent: string | null; questions: Question[];
}
export interface Part { partNumber: number; instruction: string; groups: Group[] }
export interface AttemptPayload {
  id: Id; examId: Id; examTitle: string; mode: Mode; status: "IN_PROGRESS";
  startedAt: string; expiresAt: string; remainingSec: number; durationSec: number;
  parts: Part[]; answers: AnswerState[];
}
export interface TranscriptLine { speaker: string; text: string; startMs?: number; endMs?: number }
export interface AiExplanation {
  trapType: string; trapNameVi: string; whyWrongVi: string; keywordEvidence: string[];
  correctReasoningVi: string; proTipVi: string; modelUsed: string;
}
export interface ReviewQuestion extends Question {
  correctOption: string; selectedOption: string | null; isCorrect: boolean; timeSpentSec: number;
  isFlagged: boolean; translationVi: string | null; explanationBase: string | null;
  skillTag: string | null; trapTags: string[]; aiExplanation: AiExplanation | null;
}
export interface ReviewGroup extends Omit<Group, "questions"> {
  transcript: TranscriptLine[] | null; questions: ReviewQuestion[];
}
export interface ReviewPayload {
  id: Id; examTitle: string; mode: Mode; status: "SUBMITTED"; submittedAt: string;
  listenScore: number | null; readScore: number | null; totalScore: number | null;
  correctCount: number; totalCount: number; listenCorrect: number; listenTotal: number;
  readCorrect: number; readTotal: number;
  partStats: { partNumber: number; correct: number; total: number; avgSec: number }[];
  parts: { partNumber: number; instruction: string; groups: ReviewGroup[] }[];
}
export interface AttemptHistoryItem {
  id: Id; examTitle: string; mode: Mode; status: string; listenScore: number | null;
  readScore: number | null; totalScore: number | null; submittedAt: string | null;
}
export interface PlacementQuestion {
  id: Id; partNumber: number; content: string; options: string[]; passageHtml: string | null;
  imageUrl: string | null; imageUrls?: string[] | null; audioUrl: string | null;
  transcriptForVoice?: { speaker: string; text: string }[] | null;
}
export interface PlacementStart { attemptId: Id; total: number; answered: number; question: PlacementQuestion }
export interface PlacementAnswerResult {
  isCorrect: boolean; answered: number; total: number; done: boolean; question: PlacementQuestion | null;
}
export interface RadarPoint { part: number; label: string; score: number; correct?: number; total?: number }
export interface Weakness { part: number; label: string; reason: string }
export interface PlacementResult {
  estimatedListening: number; estimatedReading: number; estimatedTotal: number; bandLabel: string;
  radar: RadarPoint[]; topWeaknesses: Weakness[];
  roadmap30Days: { day: number; focus: string; tasks: string[] }[];
}
export interface ScoreHistoryItem {
  date: string;
  submittedAt?: string;
  label?: string;
  mode?: string;
  attemptId?: Id;
  total: number;
  listen: number;
  read: number;
}
export interface Dashboard {
  user: User; latestScore: number | null; bestScore?: number | null; attemptsCount?: number;
  targetScore: number | null; daysToExam: number | null;
  streakDays: number; studiedToday?: boolean; streakAtRisk?: boolean;
  activeAttemptId: Id | null; dueFlashcards: number; dueMistakes: number;
  totalFlashcards?: number; totalMistakes?: number;
  dailySprintDoneToday: boolean; radar: RadarPoint[]; topWeaknesses: Weakness[];
  scoreHistory: ScoreHistoryItem[];
}
export interface Pace {
  parts: { part: number; avgSec: number; benchmarkSec: number; status: "OK" | "SLOW" | "NO_DATA"; warning: string | null }[];
  slowest: { questionId: Id; partNumber: number; timeSpentSec: number; content: string }[];
  trapFrequency: { trapType: string; trapNameVi: string; count: number }[];
}
export interface ExplainResult {
  explanation: AiExplanation; cacheHit: boolean; cacheTier: "L1_MEMORY" | "L2_DB" | "L3_AI"; latencyMs: number;
}
export interface MistakeItem {
  id: Id; questionId: Id; partNumber: number; trapType: string; trapNameVi: string;
  masteryLevel: number; nextReviewAt: string | null; isDue: boolean;
  question: { content: string; options: string[]; passageHtml: string | null; imageUrl: string | null; imageUrls?: string[] | null; audioUrl: string | null };
  chosenOption: string | null; aiExplanation: AiExplanation | null;
}
export interface Flashcard {
  id: Id; word: string; phonetic: string | null; meaning: string; contextSentence: string | null;
  audioClipUrl: string | null; intervalDays: number; easeFactor: number; repetitions: number; dueAt: string;
}
export interface FlashStats { total: number; due: number; limit: number | null }
export interface Lookup { word: string; phonetic: string | null; meaningVi: string; partOfSpeech: string | null; exampleNoteVi: string | null }
export interface Drill {
  questionId: Id; partNumber: number; content: string; options: string[];
  passageHtml: string | null; imageUrl: string | null; imageUrls?: string[] | null; audioUrl: string | null;
}
export interface DailySprint {
  date: string; completedToday: boolean; estimatedMinutes: number; flashcards: Flashcard[];
  mistakes: MistakeItem[]; drills: Drill[];
}
export interface SprintCompleteResult {
  streakDays: number;
  studiedToday?: boolean;
  completedToday: boolean;
  user?: User;
}
export interface AdminExam {
  id: Id; code: string; title: string; type: string; isPro?: boolean; status: string; totalQuestions: number; createdAt: string;
}

export interface UserUsageSummary {
  tier: string;
  isPro: boolean;
  usageDate: string;
  aiChat: { used: number; limit: number | null };
  aiExplain: { used: number; limit: number | null };
  flashcards: { used: number; limit: number | null };
}

export const PART_LABELS: Record<number, string> = {
  1: "Tranh tả người/vật", 2: "Hỏi – Đáp", 3: "Hội thoại", 4: "Bài nói",
  5: "Hoàn thành câu", 6: "Hoàn thành đoạn văn", 7: "Đọc hiểu",
};
