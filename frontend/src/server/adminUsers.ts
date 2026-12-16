import type { AdminUserActivityStatus, AdminUserItem, AdminUsersResponse } from "@/types/toeic";
import { toVietnamLocalPhone } from "./leads";
import { getStreakSummary, getVietnamDateKey, type StoredAttempt, type StoreState } from "./store";

const VN_TZ_OFFSET_MS = 7 * 60 * 60 * 1000;
const ONLINE_WINDOW_MS = 15 * 60_000;
const RECENT_WINDOW_MS = 7 * 86_400_000;

function hasAnsweredExamAttempt(a: StoredAttempt): boolean {
  if (a.mode === "PLACEMENT") return true;
  for (const ans of a.answers.values()) {
    if (ans.selectedOption) return true;
  }
  return false;
}

function toVnDateKeyFromIso(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return new Date(ms + VN_TZ_OFFSET_MS).toISOString().slice(0, 10);
}

function classifyActivity(params: {
  lastActiveAt: string | null;
  lastStudyDate: string | null;
  studiedToday: boolean;
  todayVn: string;
}): AdminUserActivityStatus {
  const now = Date.now();
  const activeMs = params.lastActiveAt ? Date.parse(params.lastActiveAt) : NaN;
  if (!Number.isNaN(activeMs) && now - activeMs <= ONLINE_WINDOW_MS) {
    return "ONLINE";
  }
  const activeVnDate = toVnDateKeyFromIso(params.lastActiveAt);
  if (params.studiedToday || activeVnDate === params.todayVn) {
    return "ACTIVE_TODAY";
  }
  if (!Number.isNaN(activeMs) && now - activeMs <= RECENT_WINDOW_MS) {
    return "RECENT";
  }
  if (params.lastStudyDate) {
    const studyMs = Date.parse(`${params.lastStudyDate.slice(0, 10)}T00:00:00Z`);
    if (!Number.isNaN(studyMs) && now - studyMs <= RECENT_WINDOW_MS) {
      return "RECENT";
    }
  }
  return "INACTIVE";
}

function computeProgress(params: {
  quickTestScore: number | null;
  latestExamScore: number | null;
  targetScore: number | null;
  completedExamsCount: number;
  flashcardsTotal: number;
  flashcardsMastered: number;
  streakDays: number;
  dailySprintDoneToday: boolean;
}): { percent: number; stage: string } {
  const target = params.targetScore || 650;
  const bestScore = Math.max(params.quickTestScore ?? 0, params.latestExamScore ?? 0);
  if (bestScore >= target && bestScore > 0) {
    return { percent: 100, stage: "Đã đạt mục tiêu" };
  }

  let score = 0;
  if (params.quickTestScore !== null) score += 25;
  score += Math.min(30, params.completedExamsCount * 15);
  if (params.flashcardsMastered > 0) score += 15;
  else if (params.flashcardsTotal > 0) score += 8;
  if (params.dailySprintDoneToday || params.streakDays >= 3) score += 15;
  else if (params.streakDays >= 1) score += 8;
  if (bestScore > 0) {
    score += Math.min(15, Math.round((bestScore / Math.max(target, 250)) * 15));
  }

  const percent = Math.min(99, Math.max(0, score));
  let stage = "Chưa bắt đầu";
  if (percent === 0) stage = "Chưa bắt đầu";
  else if (percent <= 30) stage = "Đã Test nhanh";
  else if (percent <= 65) stage = "Đang luyện tập";
  else stage = "Đang bứt tốc";

  return { percent, stage };
}

const ACTIVITY_RANK: Record<AdminUserActivityStatus, number> = {
  ONLINE: 4,
  ACTIVE_TODAY: 3,
  RECENT: 2,
  INACTIVE: 1,
};

export function buildAdminUsers(
  store: StoreState,
  filters?: { q?: string; activity?: string; provider?: string; tier?: string },
): AdminUsersResponse {
  const nowMs = Date.now();
  const todayVn = getVietnamDateKey(0);
  const allItems: AdminUserItem[] = [];

  for (const u of store.users) {
    const streak = getStreakSummary(u);
    const userAttempts = store.attempts.filter((a) => a.userId === u.id);

    const submittedPlacements = userAttempts
      .filter((a) => a.mode === "PLACEMENT" && a.status === "SUBMITTED" && a.placementResult)
      .sort((a, b) => (b.submittedAt || "").localeCompare(a.submittedAt || ""));
    const latestPlacement = submittedPlacements[0]?.placementResult ?? null;

    const submittedExams = userAttempts
      .filter(
        (a) =>
          a.mode !== "PLACEMENT" &&
          a.status === "SUBMITTED" &&
          (a.listenScore !== null || a.readScore !== null) &&
          hasAnsweredExamAttempt(a),
      )
      .sort((a, b) => (b.submittedAt || "").localeCompare(a.submittedAt || ""));
    const latestExam = submittedExams[0];
    const latestExamScore = latestExam
      ? (latestExam.listenScore ?? 0) + (latestExam.readScore ?? 0)
      : null;

    const userCards = store.flashcards.filter((c) => c.userId === u.id);
    const flashcardsMastered = userCards.filter((c) => c.repetitions >= 2).length;

    const userMistakes = store.mistakes.filter((m) => m.userId === u.id);
    const mistakesMastered = userMistakes.filter((m) => m.masteryLevel >= 3).length;

    const quickTestScore = latestPlacement?.estimatedTotal ?? null;
    const dailySprintDoneToday = u.lastSprintDate === todayVn;

    const latestAttemptAt =
      userAttempts
        .map((a) => a.submittedAt || a.startedAt)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null;

    const effectiveLastActiveAt =
      [u.lastActiveAt, latestAttemptAt]
        .filter((x): x is string => Boolean(x))
        .sort()
        .at(-1) ?? null;

    const activeSessionsCount = store.refreshTokens.filter(
      (t) => t.userId === u.id && !t.revoked && t.expiresAt > nowMs,
    ).length;

    const accountStatus = u.accountStatus === "LOCKED" ? "LOCKED" : "ACTIVE";
    const isLoggedIn = accountStatus !== "LOCKED" && Boolean(u.isLoggedIn || activeSessionsCount > 0);

    const activityStatus = classifyActivity({
      lastActiveAt: effectiveLastActiveAt,
      lastStudyDate: u.lastStudyDate,
      studiedToday: streak.studiedToday,
      todayVn,
    });

    const progress = computeProgress({
      quickTestScore,
      latestExamScore,
      targetScore: u.targetScore ?? 650,
      completedExamsCount: submittedExams.length,
      flashcardsTotal: userCards.length,
      flashcardsMastered,
      streakDays: streak.streakDays,
      dailySprintDoneToday,
    });

    allItems.push({
      userId: u.id,
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      tier: u.tier,
      authProvider: u.authProvider,
      accountStatus,
      isLoggedIn,
      loginCount: Math.max(0, Number(u.loginCount ?? 0)),
      activeSessionsCount,
      lastLoginAt: u.lastLoginAt ?? null,
      lastLogoutAt: u.lastLogoutAt ?? null,
      profileCompleted: u.role === "ADMIN" || u.authProvider === "LOCAL" ? true : Boolean(u.profileCompleted),
      phoneNumber: u.phoneNumber,
      phoneLocal: toVietnamLocalPhone(u.phoneNumber),
      phoneVerified: Boolean(u.phoneVerified && u.phoneNumber),
      currentLevel: u.currentLevel ?? null,
      targetScore: u.targetScore ?? null,
      examDate: u.examDate ?? null,
      activityStatus,
      lastActiveAt: effectiveLastActiveAt,
      lastStudyDate: u.lastStudyDate,
      createdAt: u.createdAt ?? null,
      streakDays: streak.streakDays,
      studiedToday: streak.studiedToday,
      dailySprintDoneToday,
      quickTestScore,
      quickTestListen: latestPlacement?.estimatedListening ?? null,
      quickTestRead: latestPlacement?.estimatedReading ?? null,
      quickTestBand: latestPlacement?.bandLabel ?? null,
      completedExamsCount: submittedExams.length,
      latestExamScore,
      flashcardsTotal: userCards.length,
      flashcardsMastered,
      mistakesTotal: userMistakes.length,
      mistakesMastered,
      progressPercent: progress.percent,
      progressStage: progress.stage,
    });
  }

  const summary = {
    totalUsers: allItems.length,
    onlineNow: allItems.filter((x) => x.activityStatus === "ONLINE" && x.accountStatus !== "LOCKED").length,
    loggedInNow: allItems.filter((x) => x.isLoggedIn).length,
    activeToday: allItems.filter(
      (x) => x.activityStatus === "ONLINE" || x.activityStatus === "ACTIVE_TODAY",
    ).length,
    completedQuickTest: allItems.filter((x) => x.quickTestScore !== null).length,
    proUsers: allItems.filter((x) => x.tier === "PRO").length,
    lockedUsers: allItems.filter((x) => x.accountStatus === "LOCKED").length,
  };

  const q = (filters?.q || "").trim().toLowerCase();
  const activity = (filters?.activity || "ALL").toUpperCase();
  const provider = (filters?.provider || "ALL").toUpperCase();
  const tier = (filters?.tier || "ALL").toUpperCase();

  const items = allItems
    .filter((item) => {
      if (activity === "LOCKED" && item.accountStatus !== "LOCKED") return false;
      if (activity === "LOGGED_IN" && !item.isLoggedIn) return false;
      if (activity === "LOGGED_OUT" && item.isLoggedIn) return false;
      if (
        (activity === "ONLINE" || activity === "ACTIVE_TODAY" || activity === "RECENT" || activity === "INACTIVE") &&
        item.activityStatus !== activity
      ) {
        return false;
      }
      if (provider !== "ALL" && item.authProvider !== provider) return false;
      if (tier !== "ALL" && item.tier !== tier) return false;
      if (q) {
        const hay = [
          item.fullName,
          item.email,
          item.phoneNumber || "",
          item.phoneLocal || "",
          item.currentLevel || "",
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.isLoggedIn !== b.isLoggedIn) return Number(b.isLoggedIn) - Number(a.isLoggedIn);
      const rankDiff = ACTIVITY_RANK[b.activityStatus] - ACTIVITY_RANK[a.activityStatus];
      if (rankDiff !== 0) return rankDiff;
      const activeDiff = (b.lastActiveAt || "").localeCompare(a.lastActiveAt || "");
      if (activeDiff !== 0) return activeDiff;
      return b.progressPercent - a.progressPercent || b.userId - a.userId;
    });

  return { summary, items };
}
