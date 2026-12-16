import { NextResponse } from "next/server";
import { TOEIC_600_WORDS } from "@/data/toeic600";
import { PRO_LIMITS, isUserPro } from "@/lib/proLimits";
import { normalizeVietnamPhone } from "./crypto";
import {
  applySm2, calcListening, calcReading, calcTotal, diagnosePlacement, explainMistake,
  lookupVocab, PACE_BENCHMARK_SEC, PART_LABELS_VI, TRAP_NAMES_VI, updateIrtTheta,
} from "./domain";
import { isDatabaseConfigured, pingDatabase } from "./db/client";
import { dbConsumeDailyUsage, dbGetDailyUsage } from "./db/repo";
import { isR2Configured } from "./r2";
import {
  getAuthUserFromStore,
  getStoreAsync,
  getStreakSummary,
  getVietnamDateKey,
  importExamIntoStore,
  nextIdAsync,
  persistAiCache,
  persistAttempt,
  persistExam,
  persistFlashcard,
  persistMistake,
  persistReport,
  persistUser,
  removeExam,
  removeFlashcard,
  touchUserActivity,
  toUserDto,
  updateStreak,
  type RawExamJson,
  type StoredAttempt,
  type StoredMistake,
  type StoredQuestion,
  type StoreState,
  type StoredUser,
} from "./store";

const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60];

function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

function buildAttemptPayload(s: StoreState, a: StoredAttempt) {
  const exam = s.exams.find((e) => e.id === a.examId)!;
  const remainingSec = a.expiresAt ? Math.max(0, Math.floor((new Date(a.expiresAt).getTime() - Date.now()) / 1000)) : 0;
  const durationSec = a.expiresAt ? Math.floor((new Date(a.expiresAt).getTime() - new Date(a.startedAt).getTime()) / 1000) : 0;
  return {
    id: a.id,
    examId: exam.id,
    examTitle: exam.title,
    mode: a.mode,
    status: a.status,
    startedAt: a.startedAt,
    expiresAt: a.expiresAt,
    remainingSec,
    durationSec,
    parts: exam.parts
      .filter((p) => a.selectedParts.includes(p.partNumber))
      .map((p) => ({
        partNumber: p.partNumber,
        instruction: p.instruction,
        groups: p.groups.map((g) => ({
          id: g.id,
          passageHtml: g.passageHtml,
          imageUrl: g.imageUrl,
          imageUrls: g.imageUrls,
          audioUrl: g.audioUrl,
          accent: g.accent,
          questions: g.questions.map((q) => ({
            id: q.id,
            orderNo: q.orderNo,
            partNumber: q.partNumber,
            content: q.content,
            options: q.options,
          })),
        })),
      })),
    answers: Array.from(a.answers.values()).map((x) => ({
      questionId: x.questionId,
      selectedOption: x.selectedOption,
      timeSpentSec: x.timeSpentSec,
      isFlagged: x.isFlagged,
    })),
  };
}

function hasAnsweredQuestions(a: StoredAttempt): boolean {
  if (a.mode === "PLACEMENT") return true;
  for (const ans of a.answers.values()) {
    if (ans.selectedOption) return true;
  }
  return false;
}

async function finalizeAttempt(s: StoreState, a: StoredAttempt, user: StoredUser) {
  if (a.status === "SUBMITTED") return;
  const exam = s.exams.find((e) => e.id === a.examId)!;
  const qs = exam.parts.filter((p) => a.selectedParts.includes(p.partNumber)).flatMap((p) => p.groups.flatMap((g) => g.questions));
  let lc = 0, lt = 0, rc = 0, rt = 0, answeredCount = 0;
  for (const q of qs) {
    let ans = a.answers.get(q.id);
    if (!ans) {
      ans = { questionId: q.id, selectedOption: null, isCorrect: false, timeSpentSec: 0, isFlagged: false };
      a.answers.set(q.id, ans);
    }
    if (ans.selectedOption) answeredCount++;
    ans.isCorrect = ans.selectedOption !== null && ans.selectedOption === q.correctOption;
    if (q.partNumber <= 4) { lt++; if (ans.isCorrect) lc++; } else { rt++; if (ans.isCorrect) rc++; }
    if (!ans.isCorrect) {
      const trap = q.trapTags[0] || q.skillTag || "GENERAL";
      const existing = s.mistakes.find((m) => m.userId === user.id && m.questionId === q.id);
      if (existing) {
        existing.chosenOption = ans.selectedOption ?? "";
        existing.masteryLevel = 0;
        existing.nextReviewAt = new Date(Date.now() + 3 * 86400_000).toISOString();
        await persistMistake(existing);
      } else {
        const m: StoredMistake = {
          id: await nextIdAsync(s),
          userId: user.id,
          questionId: q.id,
          chosenOption: ans.selectedOption ?? "",
          trapType: TRAP_NAMES_VI[trap] ? trap : "GENERAL",
          masteryLevel: 0,
          nextReviewAt: new Date(Date.now() + 3 * 86400_000).toISOString(),
        };
        s.mistakes.push(m);
        await persistMistake(m);
      }
    }
  }
  if (a.mode === "EXAM" && answeredCount > 0) {
    a.listenScore = calcListening(lc, lt);
    a.readScore = calcReading(rc, rt);
  }
  a.status = "SUBMITTED";
  a.submittedAt = new Date().toISOString();
  updateStreak(user);
  await persistAttempt(a);
  await persistUser(user);
}

function buildReviewPayload(s: StoreState, a: StoredAttempt) {
  const exam = s.exams.find((e) => e.id === a.examId)!;
  let lc = 0, lt = 0, rc = 0, rt = 0;
  const partStats: { partNumber: number; correct: number; total: number; avgSec: number }[] = [];
  const parts = exam.parts
    .filter((p) => a.selectedParts.includes(p.partNumber))
    .map((p) => {
      let pc = 0, pt = 0, secSum = 0, secN = 0;
      const groups = p.groups.map((g) => ({
        id: g.id,
        passageHtml: g.passageHtml,
        imageUrl: g.imageUrl,
        imageUrls: g.imageUrls,
        audioUrl: g.audioUrl,
        accent: g.accent,
        transcript: g.transcript,
        questions: g.questions.map((q) => {
          const ans = a.answers.get(q.id);
          const ok = ans?.isCorrect ?? false;
          pt++; if (ok) pc++;
          if (q.partNumber <= 4) { lt++; if (ok) lc++; } else { rt++; if (ok) rc++; }
          if (ans && ans.timeSpentSec > 0) { secSum += ans.timeSpentSec; secN++; }
          const cachedAi = !ok && ans?.selectedOption ? s.aiCache.get(`${q.id}:${ans.selectedOption}`) ?? null : null;
          return {
            id: q.id,
            orderNo: q.orderNo,
            partNumber: q.partNumber,
            content: q.content,
            options: q.options,
            correctOption: q.correctOption,
            selectedOption: ans?.selectedOption ?? null,
            isCorrect: ok,
            timeSpentSec: ans?.timeSpentSec ?? 0,
            isFlagged: ans?.isFlagged ?? false,
            translationVi: q.translationVi,
            explanationBase: q.explanationBase,
            skillTag: q.skillTag,
            trapTags: q.trapTags,
            aiExplanation: cachedAi,
          };
        }),
      }));
      partStats.push({ partNumber: p.partNumber, correct: pc, total: pt, avgSec: secN ? Math.round((10 * secSum) / secN) / 10 : 0 });
      return { partNumber: p.partNumber, instruction: p.instruction, groups };
    });

  return {
    id: a.id,
    examTitle: exam.title,
    mode: a.mode,
    status: a.status,
    submittedAt: a.submittedAt,
    listenScore: a.listenScore,
    readScore: a.readScore,
    totalScore: calcTotal(a.listenScore, a.readScore),
    correctCount: lc + rc,
    totalCount: lt + rt,
    listenCorrect: lc,
    listenTotal: lt,
    readCorrect: rc,
    readTotal: rt,
    partStats,
    parts,
  };
}

function buildRadar(s: StoreState, userId: number) {
  const rows: { partNumber: number; isCorrect: boolean }[] = [];
  for (const a of s.attempts) {
    if (a.userId !== userId || a.status !== "SUBMITTED" || !hasAnsweredQuestions(a)) continue;
    for (const ans of a.answers.values()) {
      const ref = s.questionsById.get(ans.questionId);
      if (ref) rows.push({ partNumber: ref.question.partNumber, isCorrect: ans.isCorrect });
    }
  }
  return [1, 2, 3, 4, 5, 6, 7].map((part) => {
    const xs = rows.filter((r) => r.partNumber === part);
    const c = xs.filter((x) => x.isCorrect).length;
    return { part, label: PART_LABELS_VI[part], score: xs.length ? Math.round((1000 * c) / xs.length) / 10 : 0, correct: c, total: xs.length };
  });
}

function buildMistakeItems(s: StoreState, logs: StoredMistake[]) {
  const now = Date.now();
  return logs
    .map((m) => {
      const ref = s.questionsById.get(m.questionId);
      if (!ref) return null;
      return {
        id: m.id,
        questionId: m.questionId,
        partNumber: ref.question.partNumber,
        trapType: m.trapType,
        trapNameVi: TRAP_NAMES_VI[m.trapType] || m.trapType,
        masteryLevel: m.masteryLevel,
        nextReviewAt: m.nextReviewAt,
        isDue: new Date(m.nextReviewAt).getTime() <= now && m.masteryLevel < 5,
        question: {
          content: ref.question.content,
          options: ref.question.options,
          passageHtml: ref.group.passageHtml,
          imageUrl: ref.group.imageUrl,
          imageUrls: ref.group.imageUrls,
          audioUrl: ref.group.audioUrl,
        },
        chosenOption: m.chosenOption,
        aiExplanation: s.aiCache.get(`${m.questionId}:${m.chosenOption}`) ?? null,
      };
    })
    .filter(Boolean);
}

function toPlacementQuestion(s: StoreState, q: StoredQuestion) {
  const ref = s.questionsById.get(q.id)!;
  return {
    id: q.id,
    partNumber: q.partNumber,
    content: q.content,
    options: q.options,
    passageHtml: ref.group.passageHtml,
    imageUrl: ref.group.imageUrl,
    imageUrls: ref.group.imageUrls,
    audioUrl: ref.group.audioUrl,
    transcriptForVoice: q.partNumber <= 4 ? ref.group.transcript.map((t) => ({ speaker: t.speaker, text: t.text })) : null,
  };
}

function pickAdaptiveQuestion(s: StoreState, part: number, asked: number[], targetDiff: number): StoredQuestion | null {
  const pool = Array.from(s.questionsById.values())
    .map((x) => x.question)
    .filter((q) => q.partNumber === part && !asked.includes(q.id));
  if (!pool.length) return null;
  pool.sort((a, b) => Math.abs(a.difficultyLevel - targetDiff) - Math.abs(b.difficultyLevel - targetDiff));
  return pool[0];
}

export async function dispatchApi(req: Request, slug: string[]): Promise<Response> {
  const method = req.method.toUpperCase();
  const path = "/" + slug.join("/");
  const url = new URL(req.url);

  if (method === "GET" && path === "/health") {
    const dbConfigured = isDatabaseConfigured();
    const dbOk = dbConfigured ? await pingDatabase() : false;
    const aiProvider = process.env.GEMINI_API_KEY?.trim()
      ? "gemini"
      : process.env.GROQ_API_KEY?.trim()
        ? "groq"
        : process.env.OPENAI_API_KEY?.trim()
          ? "openai"
          : "rules";
    const otpChannel =
      process.env.ESMS_API_KEY?.trim() && process.env.ESMS_SECRET_KEY?.trim()
        ? "esms"
        : process.env.SPEEDSMS_ACCESS_TOKEN?.trim()
          ? "speedsms"
          : process.env.TWILIO_ACCOUNT_SID?.trim() && process.env.TWILIO_AUTH_TOKEN?.trim() && process.env.TWILIO_FROM?.trim()
            ? "twilio"
            : (process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim()) || process.env.RESEND_API_KEY?.trim()
              ? "email-fallback"
              : "none";
    return json({
      status: "ok",
      runtime: "nextjs-vercel",
      database: dbConfigured ? "postgresql" : "memory",
      databaseConnected: dbOk,
      storage: isR2Configured() ? "cloudflare-r2" : "local",
      ai: aiProvider,
      aiBackup: process.env.GROQ_API_KEY?.trim() ? "groq" : null,
      geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
      groqModel: process.env.GROQ_MODEL?.trim() || "qwen/qwen3.8-27b",
      otpChannel,
    });
  }

  const s = await getStoreAsync();
  const user = getAuthUserFromStore(req, s);
  if (!user) return json({ error: "Chưa đăng nhập." }, 401);

  // ---------- Users ----------
  if (method === "GET" && path === "/users/me") {
    if (touchUserActivity(user)) await persistUser(user);
    return json(toUserDto(user));
  }
  if (method === "PUT" && path === "/users/me/profile") {
    const b = (await req.json().catch(() => ({}))) as {
      fullName?: string;
      phoneNumber?: string | null;
      currentLevel?: string | null;
      targetScore?: number | null;
      examDate?: string | null;
    };
    const fullName = typeof b.fullName === "string" ? b.fullName.trim() : user.fullName;
    if (fullName.length < 2 || fullName.length > 80) {
      return json({ error: "Họ và tên phải từ 2 đến 80 ký tự." }, 422);
    }
    const rawPhone = typeof b.phoneNumber === "string" ? b.phoneNumber.trim() : "";
    let normalizedPhone: string | null = user.phoneNumber;
    if (rawPhone) {
      const parsed = normalizeVietnamPhone(rawPhone);
      if (!parsed) {
        return json({ error: "Số điện thoại Việt Nam chưa đúng định dạng (ví dụ: 0912345678)." }, 422);
      }
      normalizedPhone = parsed;
    } else if (user.authProvider === "GOOGLE" && !user.phoneNumber) {
      return json({ error: "Vui lòng nhập số điện thoại liên hệ để hoàn tất hồ sơ." }, 422);
    } else if (b.phoneNumber === null || b.phoneNumber === "") {
      if (user.authProvider === "GOOGLE") {
        return json({ error: "Tài khoản Google cần số điện thoại liên hệ." }, 422);
      }
      normalizedPhone = null;
    }

    if (normalizedPhone !== user.phoneNumber) {
      user.phoneVerified = false;
    }
    user.fullName = fullName;
    user.phoneNumber = normalizedPhone;
    if (b.currentLevel !== undefined) {
      const lvl = typeof b.currentLevel === "string" ? b.currentLevel.trim().slice(0, 60) : "";
      user.currentLevel = lvl || null;
    }
    if (b.targetScore !== undefined && b.targetScore !== null) {
      const n = Number(b.targetScore);
      if (Number.isFinite(n)) {
        user.targetScore = Math.round(Math.max(250, Math.min(990, n)) / 5) * 5;
      }
    }
    if (b.examDate !== undefined) {
      const rawDate = typeof b.examDate === "string" ? b.examDate.trim() : "";
      user.examDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : null;
    }
    user.profileCompleted = true;
    user.lastActiveAt = new Date().toISOString();
    await persistUser(user);
    return json(toUserDto(user));
  }
  if (method === "PUT" && path === "/users/me/goals") {
    const b = (await req.json().catch(() => ({}))) as { targetScore?: number | null; examDate?: string | null };
    if (b.targetScore !== undefined && b.targetScore !== null) {
      const n = Number(b.targetScore);
      if (Number.isFinite(n)) {
        const clamped = Math.max(250, Math.min(990, n));
        user.targetScore = Math.round(clamped / 5) * 5;
      }
    }
    if (b.examDate !== undefined) {
      const rawDate = typeof b.examDate === "string" ? b.examDate.trim() : "";
      user.examDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate) ? rawDate.slice(0, 10) : null;
    }
    await persistUser(user);
    return json(toUserDto(user));
  }

  if (method === "GET" && path === "/users/me/usage") {
    const usageDate = getVietnamDateKey();
    const pro = isUserPro(user);
    const daily = await dbGetDailyUsage(user.id, usageDate);
    const flashcardsUsed = s.flashcards.filter((f) => f.userId === user.id).length;
    return json({
      tier: user.tier,
      isPro: pro,
      usageDate,
      aiChat: {
        used: daily.aiChatCount,
        limit: pro ? null : PRO_LIMITS.FREE_AI_CHAT_PER_DAY,
      },
      aiExplain: {
        used: daily.aiExplainCount,
        limit: pro ? null : PRO_LIMITS.FREE_AI_EXPLAIN_PER_DAY,
      },
      flashcards: {
        used: flashcardsUsed,
        limit: pro ? null : PRO_LIMITS.FREE_FLASHCARDS_MAX,
      },
    });
  }

  // ---------- Exams ----------
  if (method === "GET" && path === "/exams") {
    return json(
      s.exams.map((e) => {
        const partCounts: Record<string, number> = {};
        for (const p of e.parts) partCounts[String(p.partNumber)] = p.groups.reduce((a, g) => a + g.questions.length, 0);
        return {
          id: e.id,
          code: e.code,
          title: e.title,
          type: e.type,
          isPro: typeof e.isPro === "boolean" ? e.isPro : e.type === "FULL",
          totalQuestions: Object.values(partCounts).reduce((a, b) => a + b, 0),
          durationSec: e.durationSec,
          partCounts,
        };
      }),
    );
  }
  if (method === "POST" && path === "/exams/report-question") {
    const b = (await req.json().catch(() => ({}))) as { questionId?: number; reason?: string };
    const report = {
      id: await nextIdAsync(s),
      userId: user.id,
      questionId: Number(b.questionId),
      reason: b.reason || "",
      createdAt: new Date().toISOString(),
    };
    s.reports.push(report);
    await persistReport(report);
    return new NextResponse(null, { status: 204 });
  }

  // ---------- Attempts ----------
  if (method === "POST" && path === "/attempts/start") {
    const b = (await req.json().catch(() => ({}))) as { examId?: number; mode?: string; parts?: number[] };
    const exam = s.exams.find((e) => e.id === Number(b.examId));
    if (!exam) return json({ error: "Không tìm thấy đề thi." }, 404);
    const examIsPro = typeof exam.isPro === "boolean" ? exam.isPro : exam.type === "FULL";
    if (examIsPro && !isUserPro(user)) {
      return json(
        {
          error: `Đề thi "${exam.title}" dành riêng cho tài khoản PRO. Nâng cấp PRO để mở khóa toàn bộ kho đề!`,
          code: "PRO_REQUIRED",
          feature: "PRO_EXAM",
          upgradeUrl: "/pricing",
        },
        403,
      );
    }
    const mode = b.mode?.toUpperCase() === "PRACTICE" ? "PRACTICE" : "EXAM";
    const selectedParts =
      mode === "EXAM"
        ? exam.parts.map((p) => p.partNumber)
        : (b.parts?.length ? b.parts : [1, 2, 3, 4, 5, 6, 7]).filter((p) => p >= 1 && p <= 7);

    for (const old of s.attempts) {
      if (old.userId === user.id && old.status === "IN_PROGRESS" && old.mode !== "PLACEMENT") {
        old.status = "SUBMITTED";
        old.submittedAt = new Date().toISOString();
        await persistAttempt(old);
      }
    }
    const now = Date.now();
    const attempt: StoredAttempt = {
      id: await nextIdAsync(s),
      userId: user.id,
      examId: exam.id,
      mode,
      status: "IN_PROGRESS",
      selectedParts,
      startedAt: new Date(now).toISOString(),
      expiresAt: mode === "EXAM" ? new Date(now + exam.durationSec * 1000).toISOString() : null,
      submittedAt: null,
      listenScore: null,
      readScore: null,
      answers: new Map(),
    };
    s.attempts.push(attempt);
    await persistAttempt(attempt);
    return json(buildAttemptPayload(s, attempt));
  }

  if (method === "GET" && path === "/attempts/active") {
    const a = [...s.attempts].reverse().find((x) => x.userId === user.id && x.status === "IN_PROGRESS" && x.mode !== "PLACEMENT");
    if (!a) return new NextResponse(null, { status: 204 });
    return json(buildAttemptPayload(s, a));
  }

  if (method === "GET" && path === "/attempts/history") {
    return json(
      [...s.attempts]
        .filter((a) => a.userId === user.id && a.mode !== "PLACEMENT")
        .reverse()
        .map((a) => ({
          id: a.id,
          examTitle: s.exams.find((e) => e.id === a.examId)?.title || "",
          mode: a.mode,
          status: a.status,
          listenScore: a.listenScore,
          readScore: a.readScore,
          totalScore: calcTotal(a.listenScore, a.readScore),
          submittedAt: a.submittedAt,
        })),
    );
  }

  const attemptMatch = path.match(/^\/attempts\/(\d+)(\/autosave|\/submit)?$/);
  if (attemptMatch) {
    const id = Number(attemptMatch[1]);
    const sub = attemptMatch[2] || "";
    const a = s.attempts.find((x) => x.id === id && x.userId === user.id && x.mode !== "PLACEMENT");
    if (!a) return json({ error: "Không tìm thấy lượt thi." }, 404);

    const upsert = (list?: { questionId: number; selectedOption: string | null; timeSpentSec: number; isFlagged: boolean }[]) => {
      for (const item of list || []) {
        const qid = Number(item.questionId);
        a.answers.set(qid, {
          questionId: qid,
          selectedOption: item.selectedOption ? item.selectedOption.trim().toUpperCase() : null,
          isCorrect: false,
          timeSpentSec: Math.max(0, Number(item.timeSpentSec || 0)),
          isFlagged: Boolean(item.isFlagged),
        });
      }
    };

    if (method === "GET" && !sub) {
      return json(a.status === "SUBMITTED" ? buildReviewPayload(s, a) : buildAttemptPayload(s, a));
    }
    if (method === "PATCH" && sub === "/autosave") {
      if (a.status !== "IN_PROGRESS") return json({ error: "Bài thi đã được nộp." }, 409);
      const b = (await req.json().catch(() => ({}))) as { answers?: Parameters<typeof upsert>[0] };
      upsert(b.answers);
      await persistAttempt(a);
      const remainingSec = a.expiresAt ? Math.max(0, Math.floor((new Date(a.expiresAt).getTime() - Date.now()) / 1000)) : 0;
      return json({ savedAt: new Date().toISOString(), remainingSec });
    }
    if (method === "POST" && sub === "/submit") {
      const b = (await req.json().catch(() => ({}))) as { answers?: Parameters<typeof upsert>[0] };
      if (a.status === "IN_PROGRESS") {
        upsert(b.answers);
        await finalizeAttempt(s, a, user);
      }
      return json(buildReviewPayload(s, a));
    }
  }

  // ---------- Placement & Quick Test (Google + OTP gated) ----------
  const isQuickTest = path.startsWith("/quick-test");
  if (path.startsWith("/placement") || isQuickTest) {
    if (isQuickTest) {
      if (user.authProvider !== "GOOGLE") {
        return json({ code: "google_auth_required", message: "Bạn cần đăng nhập bằng Google để làm bài Test nhanh." }, 403);
      }
      if (!user.phoneVerified || !user.phoneNumber) {
        return json({ code: "phone_verification_required", message: "Bạn cần thêm và xác thực số điện thoại bằng mã OTP trước khi làm Test nhanh." }, 403);
      }
    }

    if (method === "POST" && (path === "/placement/start" || path === "/quick-test/start")) {
      const plan = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7];
      const first = pickAdaptiveQuestion(s, plan[0], [], 3);
      if (!first) return json({ error: "Chưa có câu hỏi." }, 400);
      const attempt: StoredAttempt = {
        id: await nextIdAsync(s),
        userId: user.id,
        examId: null,
        mode: "PLACEMENT",
        status: "IN_PROGRESS",
        selectedParts: [1, 2, 3, 4, 5, 6, 7],
        startedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 30 * 60_000).toISOString(),
        submittedAt: null,
        listenScore: null,
        readScore: null,
        answers: new Map(),
        placementState: { theta: 0, targetDifficulty: 3, plan, asked: [first.id], currentQuestionId: first.id },
      };
      s.attempts.push(attempt);
      await persistAttempt(attempt);
      return json({ attemptId: attempt.id, total: plan.length, answered: 0, question: toPlacementQuestion(s, first) });
    }

    const pMatch = path.match(/^\/(?:placement|quick-test)\/(\d+)\/(answer|complete)$/);
    if (method === "POST" && pMatch) {
      const id = Number(pMatch[1]);
      const action = pMatch[2];
      const a = s.attempts.find((x) => x.id === id && x.userId === user.id && x.mode === "PLACEMENT");
      if (!a || !a.placementState) return json({ error: "Không tìm thấy phiên kiểm tra." }, 404);

      if (action === "answer") {
        const b = (await req.json().catch(() => ({}))) as { questionId?: number; selectedOption?: string; timeSpentSec?: number };
        const qid = Number(b.questionId);
        const ref = s.questionsById.get(qid);
        if (!ref) return json({ error: "Câu hỏi không tồn tại." }, 400);
        const sel = b.selectedOption ? b.selectedOption.trim().toUpperCase() : null;
        const ok = sel !== null && sel === ref.question.correctOption;
        a.answers.set(qid, { questionId: qid, selectedOption: sel, isCorrect: ok, timeSpentSec: Number(b.timeSpentSec || 10), isFlagged: false });

        const st = a.placementState;
        const answered = st.asked.length;
        const step = updateIrtTheta(st.theta, ref.question.difficultyLevel, ok, answered);
        st.theta = step.theta;
        st.targetDifficulty = step.nextDifficulty;
        let done = answered >= st.plan.length;
        let nextQ = null;
        if (!done) {
          const picked = pickAdaptiveQuestion(s, st.plan[answered], st.asked, st.targetDifficulty);
          if (!picked) done = true;
          else { st.asked.push(picked.id); st.currentQuestionId = picked.id; nextQ = toPlacementQuestion(s, picked); }
        }
        await persistAttempt(a);
        return json({ isCorrect: ok, answered, total: st.plan.length, done, question: nextQ });
      }

      if (action === "complete") {
        if (a.placementResult) return json(a.placementResult);
        const samples = Array.from(a.answers.values())
          .map((ans) => {
            const ref = s.questionsById.get(ans.questionId);
            return ref ? { partNumber: ref.question.partNumber, difficulty: ref.question.difficultyLevel, isCorrect: ans.isCorrect, timeSpentSec: ans.timeSpentSec } : null;
          })
          .filter((x): x is NonNullable<typeof x> => x !== null);
        const res = diagnosePlacement(samples, user.targetScore);
        a.placementResult = res;
        a.status = "SUBMITTED";
        a.submittedAt = new Date().toISOString();
        a.listenScore = res.estimatedListening;
        a.readScore = res.estimatedReading;
        user.hasCompletedPlacement = true;
        updateStreak(user);
        await persistAttempt(a);
        await persistUser(user);
        return json(res);
      }
    }
  }

  // ---------- Analytics ----------
  if (method === "GET" && path === "/analytics/radar-7parts") return json(buildRadar(s, user.id));

  if (method === "GET" && path === "/analytics/dashboard") {
    const submitted = s.attempts.filter(
      (a) =>
        a.userId === user.id &&
        a.status === "SUBMITTED" &&
        a.listenScore !== null &&
        a.readScore !== null &&
        hasAnsweredQuestions(a),
    );
    const allScores = submitted.map((a) => ({
      submittedAt: a.submittedAt || a.startedAt,
      date: (a.submittedAt || a.startedAt).slice(0, 10),
      label:
        a.mode === "PLACEMENT"
          ? "Placement / Test nhanh"
          : s.exams.find((e) => e.id === a.examId)?.title || "Đề thi TOEIC",
      mode: a.mode,
      attemptId: a.id,
      total: calcTotal(a.listenScore, a.readScore) ?? 0,
      listen: a.listenScore ?? 0,
      read: a.readScore ?? 0,
    }));
    const history = allScores.slice(-20);
    const bestScore = allScores.length ? Math.max(...allScores.map((h) => h.total)) : null;
    const active = [...s.attempts].reverse().find((a) => a.userId === user.id && a.status === "IN_PROGRESS" && a.mode !== "PLACEMENT");
    const now = Date.now();
    const radar = buildRadar(s, user.id);
    const topWeaknesses = [...radar]
      .filter((r) => r.total > 0)
      .sort((a, b) => a.score - b.score)
      .slice(0, 3)
      .map((r) => ({ part: r.part, label: r.label, reason: `Chỉ đúng ${r.correct}/${r.total} câu (${Math.round(r.score)}%) ở Part ${r.part}.` }));
    const todayVn = getVietnamDateKey(0);
    const daysToExam =
      user.examDate && /^\d{4}-\d{2}-\d{2}/.test(user.examDate)
        ? Math.max(
            0,
            Math.round(
              (Date.parse(`${user.examDate.slice(0, 10)}T00:00:00Z`) - Date.parse(`${todayVn}T00:00:00Z`)) /
                86_400_000,
            ),
          )
        : null;
    const streak = getStreakSummary(user);
    const userFlashcards = s.flashcards.filter((c) => c.userId === user.id);
    const userMistakes = s.mistakes.filter((m) => m.userId === user.id);

    return json({
      user: toUserDto(user),
      latestScore: history.at(-1)?.total ?? null,
      bestScore,
      attemptsCount: submitted.length,
      targetScore: user.targetScore,
      daysToExam,
      streakDays: streak.streakDays,
      studiedToday: streak.studiedToday,
      streakAtRisk: streak.streakAtRisk,
      activeAttemptId: active?.id ?? null,
      dueFlashcards: userFlashcards.filter((c) => new Date(c.dueAt).getTime() <= now).length,
      totalFlashcards: userFlashcards.length,
      dueMistakes: userMistakes.filter((m) => new Date(m.nextReviewAt).getTime() <= now && m.masteryLevel < 5).length,
      totalMistakes: userMistakes.length,
      dailySprintDoneToday: user.lastSprintDate === todayVn,
      radar: radar.map((r) => ({
        part: r.part,
        label: r.label,
        score: r.score,
        correct: r.correct,
        total: r.total,
      })),
      topWeaknesses,
      scoreHistory: history,
    });
  }

  if (method === "GET" && path === "/analytics/pace") {
    const rows: { id: number; partNumber: number; content: string; timeSpentSec: number }[] = [];
    for (const a of s.attempts) {
      if (a.userId !== user.id || a.status !== "SUBMITTED") continue;
      for (const ans of a.answers.values()) {
        if (ans.timeSpentSec <= 0) continue;
        const ref = s.questionsById.get(ans.questionId);
        if (ref) rows.push({ id: ref.question.id, partNumber: ref.question.partNumber, content: ref.question.content, timeSpentSec: ans.timeSpentSec });
      }
    }
    const parts = [1, 2, 3, 4, 5, 6, 7].map((part) => {
      const xs = rows.filter((r) => r.partNumber === part);
      const bench = PACE_BENCHMARK_SEC[part];
      if (!xs.length) return { part, avgSec: 0, benchmarkSec: bench, status: "NO_DATA", warning: null };
      const avgSec = Math.round((10 * xs.reduce((a, b) => a + b.timeSpentSec, 0)) / xs.length) / 10;
      const slow = avgSec > bench;
      return {
        part,
        avgSec,
        benchmarkSec: bench,
        status: slow ? "SLOW" : "OK",
        warning: slow ? `Trung bình ${Math.round(avgSec)}s/câu, vượt mức khuyến nghị ${bench}s.` : null,
      };
    });
    const trapCounts = new Map<string, number>();
    for (const m of s.mistakes.filter((x) => x.userId === user.id)) {
      trapCounts.set(m.trapType, (trapCounts.get(m.trapType) || 0) + 1);
    }
    return json({
      parts,
      slowest: [...rows].sort((a, b) => b.timeSpentSec - a.timeSpentSec).slice(0, 5).map((r) => ({ questionId: r.id, partNumber: r.partNumber, timeSpentSec: r.timeSpentSec, content: r.content })),
      trapFrequency: Array.from(trapCounts.entries()).sort((a, b) => b[1] - a[1]).map(([trapType, count]) => ({ trapType, trapNameVi: TRAP_NAMES_VI[trapType] || trapType, count })),
    });
  }

  // ---------- AI & Mistakes ----------
  if (method === "POST" && path === "/ai/explain-mistake") {
    const t0 = Date.now();
    const b = (await req.json().catch(() => ({}))) as { questionId?: number; chosenOption?: string };
    const qid = Number(b.questionId);
    const chosen = (b.chosenOption || "").trim().toUpperCase();
    if (!isUserPro(user)) {
      const quota = await dbConsumeDailyUsage(
        user.id,
        getVietnamDateKey(),
        "aiExplainCount",
        PRO_LIMITS.FREE_AI_EXPLAIN_PER_DAY,
      );
      if (!quota.allowed) {
        return json(
          {
            error: `Bạn đã dùng hết ${PRO_LIMITS.FREE_AI_EXPLAIN_PER_DAY} lượt AI phân tích bẫy miễn phí hôm nay. Nâng cấp PRO để mở khóa không giới hạn!`,
            code: "PRO_REQUIRED",
            feature: "AI_EXPLAIN",
            used: quota.used,
            limit: quota.limit,
            upgradeUrl: "/pricing",
          },
          403,
        );
      }
    }
    const key = `${qid}:${chosen}`;
    const hit = s.aiCache.get(key);
    if (hit) {
      return json({
        explanation: hit,
        cacheHit: true,
        cacheTier: isDatabaseConfigured() ? "L2_DB" : "L1_MEMORY",
        latencyMs: Math.max(1, Date.now() - t0),
      });
    }
    const ref = s.questionsById.get(qid);
    if (!ref) return json({ error: "Không tìm thấy câu hỏi." }, 404);
    const explanation = await explainMistake({
      partNumber: ref.question.partNumber,
      content: ref.question.content,
      options: ref.question.options,
      correctOption: ref.question.correctOption,
      chosenOption: chosen,
      skillTag: ref.question.skillTag,
      trapTags: ref.question.trapTags,
      explanationBase: ref.question.explanationBase,
    });
    s.aiCache.set(key, explanation);
    await persistAiCache(key, explanation);
    return json({ explanation, cacheHit: false, cacheTier: "L3_AI", latencyMs: Math.max(2, Date.now() - t0) });
  }

  if (method === "GET" && path === "/mistakes/review-queue") {
    const filter = (url.searchParams.get("filter") || "due").toLowerCase();
    const part = url.searchParams.get("part") ? Number(url.searchParams.get("part")) : null;
    const trapType = url.searchParams.get("trapType") || "";
    const now = Date.now();
    let logs = s.mistakes.filter((m) => m.userId === user.id);
    if (filter === "due") logs = logs.filter((m) => new Date(m.nextReviewAt).getTime() <= now && m.masteryLevel < 5);
    else if (filter === "mastered") logs = logs.filter((m) => m.masteryLevel >= 5);
    if (part) logs = logs.filter((m) => s.questionsById.get(m.questionId)?.question.partNumber === part);
    if (trapType) logs = logs.filter((m) => m.trapType === trapType);
    return json(buildMistakeItems(s, logs));
  }

  const mCheck = path.match(/^\/mistakes\/(\d+)\/practice-check$/);
  if (method === "POST" && mCheck) {
    const m = s.mistakes.find((x) => x.id === Number(mCheck[1]) && x.userId === user.id);
    if (!m) return json({ error: "Không tìm thấy lỗi sai." }, 404);
    const ref = s.questionsById.get(m.questionId)!;
    const b = (await req.json().catch(() => ({}))) as { selectedOption?: string };
    const sel = (b.selectedOption || "").trim().toUpperCase();
    const ok = sel === ref.question.correctOption;
    m.masteryLevel = ok ? Math.min(5, m.masteryLevel + 1) : 0;
    const days = REVIEW_INTERVALS[Math.min(m.masteryLevel, REVIEW_INTERVALS.length - 1)];
    m.nextReviewAt = new Date(Date.now() + days * 86400_000).toISOString();
    if (!ok) m.chosenOption = sel;
    await persistMistake(m);
    const st = updateStreak(user);
    if (st.changed) await persistUser(user);
    return json({
      isCorrect: ok,
      correctOption: ref.question.correctOption,
      masteryLevel: m.masteryLevel,
      nextReviewAt: m.nextReviewAt,
      streakDays: user.streakDays,
      studiedToday: true,
    });
  }

  // ---------- Flashcards ----------
  if (method === "GET" && path === "/flashcards") {
    const dueOnly = url.searchParams.get("due") === "true";
    const now = Date.now();
    const list = s.flashcards.filter((c) => c.userId === user.id && (!dueOnly || new Date(c.dueAt).getTime() <= now));
    return json(list);
  }
  if (method === "GET" && path === "/flashcards/stats") {
    const all = s.flashcards.filter((c) => c.userId === user.id);
    const due = all.filter((c) => new Date(c.dueAt).getTime() <= Date.now()).length;
    return json({ total: all.length, due, limit: user.tier === "PRO" ? null : 100 });
  }
  if (method === "GET" && path === "/flashcards/lookup") {
    const w = url.searchParams.get("word") || "";
    if (!w.trim()) return json({ error: "Thiếu từ cần tra." }, 400);
    return json(lookupVocab(w));
  }
  if (method === "POST" && path === "/flashcards") {
    const b = (await req.json().catch(() => ({}))) as { word?: string; phonetic?: string; meaning?: string; contextSentence?: string; audioClipUrl?: string };
    if (!b.word?.trim() || !b.meaning?.trim()) return json({ error: "Cần có từ và nghĩa." }, 400);
    if (user.tier !== "PRO" && s.flashcards.filter((c) => c.userId === user.id).length >= 100) {
      return json({ error: "FREE_LIMIT" }, 403);
    }
    const card = {
      id: await nextIdAsync(s),
      userId: user.id,
      word: b.word.trim(),
      phonetic: b.phonetic || "",
      meaning: b.meaning.trim(),
      contextSentence: b.contextSentence || "",
      audioClipUrl: b.audioClipUrl || "",
      repetitions: 0,
      intervalDays: 0,
      easeFactor: 2.5,
      dueAt: new Date().toISOString(),
    };
    s.flashcards.push(card);
    await persistFlashcard(card);
    return json(card);
  }
  if (method === "POST" && path === "/flashcards/seed-starter") {
    const existing = new Set(
      s.flashcards.filter((c) => c.userId === user.id).map((c) => c.word.trim().toLowerCase()),
    );
    const limit = user.tier === "PRO" ? Infinity : 100;
    const candidates = TOEIC_600_WORDS.filter(
      (v) => v.highFreq && !existing.has(v.word.trim().toLowerCase()),
    ).slice(0, 5);
    const created = [];
    for (const v of candidates) {
      if (s.flashcards.filter((c) => c.userId === user.id).length >= limit) break;
      const card = {
        id: await nextIdAsync(s),
        userId: user.id,
        word: v.word,
        phonetic: v.phonetic,
        meaning: v.meaningVi,
        contextSentence: `${v.exampleEn} — ${v.exampleVi}`,
        audioClipUrl: "",
        repetitions: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        dueAt: new Date().toISOString(),
      };
      s.flashcards.push(card);
      await persistFlashcard(card);
      created.push(card);
    }
    return json({ added: created.length, cards: created });
  }
  const fcRev = path.match(/^\/flashcards\/(\d+)\/review$/);
  if (method === "POST" && fcRev) {
    const c = s.flashcards.find((x) => x.id === Number(fcRev[1]) && x.userId === user.id);
    if (!c) return json({ error: "Không tìm thấy thẻ." }, 404);
    const b = (await req.json().catch(() => ({}))) as { quality?: number };
    const r = applySm2(Number(b.quality ?? 4), c.repetitions, c.intervalDays, c.easeFactor);
    c.repetitions = r.repetitions;
    c.intervalDays = r.intervalDays;
    c.easeFactor = r.easeFactor;
    c.dueAt = new Date(Date.now() + r.nextDueMs).toISOString();
    await persistFlashcard(c);
    const st = updateStreak(user);
    if (st.changed) await persistUser(user);
    return json({ ...c, streakDays: user.streakDays, studiedToday: true });
  }
  const fcDel = path.match(/^\/flashcards\/(\d+)$/);
  if (method === "DELETE" && fcDel) {
    const fcId = Number(fcDel[1]);
    const idx = s.flashcards.findIndex((x) => x.id === fcId && x.userId === user.id);
    if (idx < 0) return json({ error: "Không tìm thấy thẻ." }, 404);
    s.flashcards.splice(idx, 1);
    await removeFlashcard(fcId, user.id);
    return new NextResponse(null, { status: 204 });
  }

  // ---------- Daily Sprint ----------
  if (method === "GET" && path === "/daily-sprint") {
    const now = Date.now();
    const todayVn = getVietnamDateKey(0);
    const cards = s.flashcards
      .filter((c) => c.userId === user.id && new Date(c.dueAt).getTime() <= now)
      .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
      .slice(0, 5);
    const dueLogs = s.mistakes
      .filter((m) => m.userId === user.id && new Date(m.nextReviewAt).getTime() <= now && m.masteryLevel < 5)
      .sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime())
      .slice(0, 5);
    const mistakes = buildMistakeItems(s, dueLogs);
    const radar = buildRadar(s, user.id);
    const weakParts = radar.filter((r) => r.total > 0).sort((a, b) => a.score - b.score).slice(0, 2).map((r) => r.part);
    const targetParts = weakParts.length ? weakParts : [5, 2];
    const excluded = new Set(dueLogs.map((m) => m.questionId));
    const pool = Array.from(s.questionsById.values()).filter(
      (x) => targetParts.includes(x.question.partNumber) && !excluded.has(x.question.id),
    );
    const daySeed = Number(todayVn.replace(/-/g, "")) + user.id * 13;
    const offset = pool.length > 0 ? daySeed % pool.length : 0;
    const rotated = pool.length > 0 ? [...pool.slice(offset), ...pool.slice(0, offset)] : [];
    const drills = rotated.slice(0, 6).map((x) => ({
      questionId: x.question.id,
      partNumber: x.question.partNumber,
      content: x.question.content,
      options: x.question.options,
      passageHtml: x.group.passageHtml,
      imageUrl: x.group.imageUrl,
      imageUrls: x.group.imageUrls,
      audioUrl: x.group.audioUrl,
    }));
    return json({
      date: todayVn,
      completedToday: user.lastSprintDate === todayVn,
      estimatedMinutes: Math.min(15, Math.max(5, Math.ceil(cards.length * 0.5 + mistakes.length * 1.5 + drills.length))),
      flashcards: cards,
      mistakes,
      drills,
    });
  }
  if (method === "POST" && path === "/daily-sprint/drill-check") {
    const b = (await req.json().catch(() => ({}))) as { questionId?: number; selectedOption?: string };
    const ref = s.questionsById.get(Number(b.questionId));
    if (!ref) return json({ error: "Không tìm thấy câu hỏi." }, 404);
    const ok = (b.selectedOption || "").trim().toUpperCase() === ref.question.correctOption;
    const st = updateStreak(user);
    if (st.changed) await persistUser(user);
    return json({
      isCorrect: ok,
      correctOption: ref.question.correctOption,
      explanationBase: ref.question.explanationBase,
      streakDays: user.streakDays,
      studiedToday: true,
    });
  }
  if (method === "POST" && path === "/daily-sprint/complete") {
    user.lastSprintDate = getVietnamDateKey(0);
    updateStreak(user);
    await persistUser(user);
    return json({
      streakDays: user.streakDays,
      studiedToday: true,
      completedToday: true,
      user: toUserDto(user),
    });
  }

  // ---------- Admin CMS ----------
  if (path.startsWith("/admin/exams")) {
    if (user.role !== "ADMIN") return json({ error: "Chỉ quản trị viên mới có quyền truy cập." }, 403);
    if (method === "GET" && path === "/admin/exams") {
      return json(
        s.exams.map((e) => ({
          id: e.id,
          code: e.code,
          title: e.title,
          type: e.type,
          isPro: typeof e.isPro === "boolean" ? e.isPro : e.type === "FULL",
          status: e.status,
          totalQuestions: e.parts.reduce((a, p) => a + p.groups.reduce((b, g) => b + g.questions.length, 0), 0),
          createdAt: e.createdAt,
        })),
      );
    }
    const patchMatch = path.match(/^\/admin\/exams\/(\d+)$/);
    if (method === "PATCH" && patchMatch) {
      const examId = Number(patchMatch[1]);
      const exam = s.exams.find((e) => e.id === examId);
      if (!exam) return json({ error: "Không tìm thấy đề." }, 404);
      const b = (await req.json().catch(() => ({}))) as { isPro?: unknown };
      if (typeof b.isPro !== "boolean") {
        return json({ error: "Thiếu trường isPro hợp lệ." }, 400);
      }
      exam.isPro = b.isPro;
      await persistExam(exam);
      return json({
        id: exam.id,
        code: exam.code,
        title: exam.title,
        isPro: exam.isPro,
      });
    }
    if (method === "POST" && path === "/admin/exams/import") {
      const raw = (await req.json().catch(() => null)) as RawExamJson | null;
      if (!raw || !raw.code?.trim() || !raw.title?.trim() || !raw.parts?.length) {
        return json({ errors: ["Thiếu code, title hoặc parts hợp lệ."] }, 400);
      }
      if (s.exams.some((e) => e.code === raw.code.trim())) {
        return json({ errors: [`Mã đề '${raw.code}' đã tồn tại.`] }, 400);
      }
      const blockBase = isDatabaseConfigured() ? (await nextIdAsync(s)) * 1000 : undefined;
      const imported = importExamIntoStore(s, raw, blockBase ? { startSeq: blockBase } : undefined);
      await persistExam(imported);
      const totalQuestions = imported.parts.reduce((a, p) => a + p.groups.reduce((b, g) => b + g.questions.length, 0), 0);
      return json({ id: imported.id, code: imported.code, totalQuestions });
    }
    const delMatch = path.match(/^\/admin\/exams\/(\d+)$/);
    if (method === "DELETE" && delMatch) {
      const examId = Number(delMatch[1]);
      const idx = s.exams.findIndex((e) => e.id === examId);
      if (idx < 0) return json({ error: "Không tìm thấy đề." }, 404);
      s.exams.splice(idx, 1);
      await removeExam(examId);
      return new NextResponse(null, { status: 204 });
    }
  }

  return json({ error: `Endpoint không tồn tại: ${method} /api${path}` }, 404);
}
