"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Zap, CheckCircle2, Flame, ArrowRight, RotateCw, Volume2, BookOpen } from "lucide-react";
import { api } from "@/lib/api";
import { QuickQuestion } from "@/components/QuickQuestion";
import { ErrorBox, PageHeader, Spinner } from "@/components/ui";
import { useAuthStore } from "@/stores/authStore";
import type { DailySprint, SprintCompleteResult } from "@/types/toeic";
import { cn } from "@/lib/utils";

type Stage = "cards" | "mistakes" | "drills" | "done";

export default function DailySprintPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["daily-sprint"], queryFn: () => api.get<DailySprint>("/daily-sprint") });

  const [stage, setStage] = useState<Stage>("cards");
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [checked, setChecked] = useState<{ isCorrect: boolean; correctOption: string; note?: string } | null>(null);
  const [stats, setStats] = useState({ cards: 0, mistakes: 0, drillsOk: 0, drillsTotal: 0 });
  const [finishRes, setFinishRes] = useState<SprintCompleteResult | null>(null);

  const syncStreak = (streakDays?: number, studiedToday?: boolean) => {
    if (streakDays === undefined) return;
    const { user, setUser } = useAuthStore.getState();
    if (user) {
      setUser({
        ...user,
        streakDays,
        studiedToday: studiedToday ?? true,
        streakAtRisk: false,
      });
    }
  };

  const reviewCard = useMutation({
    mutationFn: ({ id, quality }: { id: string | number; quality: number }) =>
      api.post<{ streakDays?: number; studiedToday?: boolean }>(`/flashcards/${id}/review`, { quality }),
    onSuccess: (r) => {
      syncStreak(r.streakDays, r.studiedToday);
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });

  const checkMistake = useMutation({
    mutationFn: ({ id, selectedOption }: { id: string | number; selectedOption: string }) =>
      api.post<{ isCorrect: boolean; correctOption: string; streakDays?: number; studiedToday?: boolean }>(
        `/mistakes/${id}/practice-check`,
        { selectedOption },
      ),
    onSuccess: (r) => {
      setChecked({ isCorrect: r.isCorrect, correctOption: r.correctOption });
      syncStreak(r.streakDays, r.studiedToday);
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });

  const checkDrill = useMutation({
    mutationFn: ({ questionId, selectedOption }: { questionId: string | number; selectedOption: string }) =>
      api.post<{
        isCorrect: boolean;
        correctOption: string;
        explanationBase: string;
        streakDays?: number;
        studiedToday?: boolean;
      }>("/daily-sprint/drill-check", { questionId, selectedOption }),
    onSuccess: (r) => {
      setChecked({ isCorrect: r.isCorrect, correctOption: r.correctOption, note: r.explanationBase });
      syncStreak(r.streakDays, r.studiedToday);
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });

  const completeMut = useMutation({
    mutationFn: (s: typeof stats) =>
      api.post<SprintCompleteResult>("/daily-sprint/complete", {
        flashcardsReviewed: s.cards,
        mistakesPracticed: s.mistakes,
        drillsCorrect: s.drillsOk,
        drillsTotal: s.drillsTotal,
      }),
    onSuccess: (r) => {
      setFinishRes(r);
      setStage("done");
      if (r.user) {
        useAuthStore.getState().setUser(r.user);
      } else {
        syncStreak(r.streakDays, r.studiedToday ?? true);
      }
      void qc.invalidateQueries({ queryKey: ["daily-sprint"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });

  const speakWord = (txt: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = "en-US";
      window.speechSynthesis.speak(u);
    }
  };

  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox error={q.error} />;
  const sp = q.data;

  const totalTasks = sp.flashcards.length + sp.mistakes.length + sp.drills.length;
  const doneTasks = stats.cards + stats.mistakes + stats.drillsTotal;
  const progressPct = totalTasks > 0 ? Math.min(100, Math.round((doneTasks / totalTasks) * 100)) : 0;

  // Auto-skip empty stages cleanly
  const effectiveStage: Stage =
    stage === "cards" && sp.flashcards.length === 0
      ? sp.mistakes.length > 0 ? "mistakes" : sp.drills.length > 0 ? "drills" : "done"
      : stage === "mistakes" && sp.mistakes.length === 0
      ? sp.drills.length > 0 ? "drills" : "done"
      : stage;

  const advance = (nextStats = stats) => {
    setFlipped(false);
    setPicked(null);
    setChecked(null);
    if (effectiveStage === "cards") {
      if (idx + 1 < sp.flashcards.length) {
        setIdx(idx + 1);
      } else if (sp.mistakes.length > 0) {
        setIdx(0);
        setStage("mistakes");
      } else if (sp.drills.length > 0) {
        setIdx(0);
        setStage("drills");
      } else {
        completeMut.mutate(nextStats);
      }
    } else if (effectiveStage === "mistakes") {
      if (idx + 1 < sp.mistakes.length) {
        setIdx(idx + 1);
      } else if (sp.drills.length > 0) {
        setIdx(0);
        setStage("drills");
      } else {
        completeMut.mutate(nextStats);
      }
    } else if (effectiveStage === "drills") {
      if (idx + 1 < sp.drills.length) {
        setIdx(idx + 1);
      } else {
        completeMut.mutate(nextStats);
      }
    }
  };

  const restartSprint = () => {
    setStage("cards");
    setIdx(0);
    setFlipped(false);
    setPicked(null);
    setChecked(null);
    setFinishRes(null);
    setStats({ cards: 0, mistakes: 0, drillsOk: 0, drillsTotal: 0 });
    void q.refetch();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Sprint 15 phút"
        subtitle={`Gói bài cá nhân hóa ngày ${sp.date} (~${sp.estimatedMinutes} phút): Từ vựng SRS → Sổ lỗi sai → Luyện điểm yếu.`}
      />

      {/* Overall Sprint Progress */}
      {totalTasks > 0 && effectiveStage !== "done" && (
        <div className="card space-y-2 p-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Tiến độ phiên học hôm nay</span>
            <span className="font-mono tabular-nums text-brand-700">{doneTasks} / {totalTasks} nhiệm vụ ({progressPct}%)</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600 transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        {[
          { k: "cards", lbl: `1. Flashcard (${sp.flashcards.length})`, finished: sp.flashcards.length > 0 && stats.cards >= sp.flashcards.length },
          { k: "mistakes", lbl: `2. Lỗi sai đến hạn (${sp.mistakes.length})`, finished: sp.mistakes.length > 0 && stats.mistakes >= sp.mistakes.length },
          { k: "drills", lbl: `3. Luyện điểm yếu (${sp.drills.length})`, finished: sp.drills.length > 0 && stats.drillsTotal >= sp.drills.length },
        ].map((item) => (
          <div
            key={item.k}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-xl border p-3 text-center text-xs font-semibold sm:text-sm",
              effectiveStage === item.k
                ? "border-brand-500 bg-brand-50 text-brand-700"
                : item.finished
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-500",
            )}
          >
            {item.finished && <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span className="truncate">{item.lbl}</span>
          </div>
        ))}
      </div>

      {sp.completedToday && effectiveStage !== "done" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          Bạn đã hoàn thành Daily Sprint hôm nay và giữ vững chuỗi học! Bạn vẫn có thể luyện lại để củng cố.
        </div>
      )}

      {effectiveStage === "cards" && sp.flashcards[idx] && (
        <div className="card mx-auto max-w-2xl space-y-5 text-center">
          <div className="text-xs font-semibold text-slate-400">Thẻ {idx + 1} / {sp.flashcards.length}</div>
          <div className="flex items-center justify-center gap-2.5">
            <h2 className="font-display text-3xl font-extrabold text-slate-900">{sp.flashcards[idx].word}</h2>
            <button
              type="button"
              onClick={() => speakWord(sp.flashcards[idx].word)}
              className="cursor-pointer rounded-full bg-brand-50 p-2 text-brand-700 hover:bg-brand-100"
              aria-label="Nghe phát âm"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {sp.flashcards[idx].phonetic && <div className="font-mono text-sm text-slate-500">{sp.flashcards[idx].phonetic}</div>}
          {!flipped ? (
            <button onClick={() => setFlipped(true)} className="btn-secondary mx-auto">
              <RotateCw className="h-4 w-4" aria-hidden="true" /> Lật xem nghĩa
            </button>
          ) : (
            <div className="space-y-4 border-t border-slate-100 pt-4">
              <div className="text-xl font-bold text-brand-700">{sp.flashcards[idx].meaning}</div>
              {sp.flashcards[idx].contextSentence && (
                <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{sp.flashcards[idx].contextSentence}</p>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                {[
                  { q: 1, lbl: "Quên (10p)", cls: "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100" },
                  { q: 3, lbl: "Khó", cls: "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100" },
                  { q: 4, lbl: "Nhớ", cls: "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" },
                  { q: 5, lbl: "Rất dễ", cls: "border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100" },
                ].map((r) => (
                  <button
                    key={r.q}
                    disabled={reviewCard.isPending || completeMut.isPending}
                    onClick={() => {
                      reviewCard.mutate({ id: sp.flashcards[idx].id, quality: r.q });
                      const ns = { ...stats, cards: stats.cards + 1 };
                      setStats(ns);
                      advance(ns);
                    }}
                    className={cn("btn border px-3.5 py-2 text-xs font-bold", r.cls)}
                  >
                    {r.lbl}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {effectiveStage === "mistakes" && sp.mistakes[idx] && (
        <div className="card mx-auto max-w-3xl space-y-4">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Lỗi sai {idx + 1} / {sp.mistakes.length}</span>
            <span className="badge bg-rose-100 text-rose-700">{sp.mistakes[idx].trapNameVi}</span>
          </div>
          <QuickQuestion
            content={sp.mistakes[idx].question.content}
            options={sp.mistakes[idx].question.options}
            passageHtml={sp.mistakes[idx].question.passageHtml}
            imageUrl={sp.mistakes[idx].question.imageUrl}
            imageUrls={sp.mistakes[idx].question.imageUrls}
            audioUrl={sp.mistakes[idx].question.audioUrl}
            partNumber={sp.mistakes[idx].partNumber}
            selected={picked}
            correct={checked?.correctOption ?? null}
            disabled={!!checked}
            onSelect={setPicked}
          />
          {!checked ? (
            <button
              disabled={!picked || checkMistake.isPending}
              onClick={() => picked && checkMistake.mutate({ id: sp.mistakes[idx].id, selectedOption: picked })}
              className="btn-primary"
            >
              Kiểm tra
            </button>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
              <span className={cn("text-sm font-semibold", checked.isCorrect ? "text-emerald-700" : "text-rose-700")}>
                {checked.isCorrect ? "Chuẩn xác!" : `Đáp án đúng là ${checked.correctOption}.`}
              </span>
              <button
                disabled={completeMut.isPending}
                onClick={() => {
                  const ns = { ...stats, mistakes: stats.mistakes + 1 };
                  setStats(ns);
                  advance(ns);
                }}
                className="btn-teal"
              >
                Tiếp tục <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {effectiveStage === "drills" && sp.drills[idx] && (
        <div className="card mx-auto max-w-3xl space-y-4">
          <div className="text-xs font-semibold text-slate-500">Bài luyện điểm yếu {idx + 1} / {sp.drills.length}</div>
          <QuickQuestion
            content={sp.drills[idx].content}
            options={sp.drills[idx].options}
            passageHtml={sp.drills[idx].passageHtml}
            imageUrl={sp.drills[idx].imageUrl}
            imageUrls={sp.drills[idx].imageUrls}
            audioUrl={sp.drills[idx].audioUrl}
            partNumber={sp.drills[idx].partNumber}
            selected={picked}
            correct={checked?.correctOption ?? null}
            disabled={!!checked}
            onSelect={setPicked}
          />
          {!checked ? (
            <button
              disabled={!picked || checkDrill.isPending}
              onClick={() => picked && checkDrill.mutate({ questionId: sp.drills[idx].questionId, selectedOption: picked })}
              className="btn-primary"
            >
              Kiểm tra
            </button>
          ) : (
            <div className="space-y-3 rounded-xl bg-slate-50 p-3">
              <div className={cn("text-sm font-semibold", checked.isCorrect ? "text-emerald-700" : "text-rose-700")}>
                {checked.isCorrect ? "Chính xác!" : `Đáp án đúng: ${checked.correctOption}.`}
              </div>
              {checked.note && <p className="text-sm text-slate-700">{checked.note}</p>}
              <button
                disabled={completeMut.isPending}
                onClick={() => {
                  const ns = {
                    ...stats,
                    drillsTotal: stats.drillsTotal + 1,
                    drillsOk: stats.drillsOk + (checked.isCorrect ? 1 : 0),
                  };
                  setStats(ns);
                  advance(ns);
                }}
                className="btn-teal"
              >
                {idx + 1 < sp.drills.length ? "Câu tiếp theo" : "Hoàn thành Sprint"} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      {effectiveStage === "done" && totalTasks === 0 && (
        <div className="card mx-auto max-w-xl space-y-4 py-8 text-center">
          <BookOpen className="mx-auto h-11 w-11 text-brand-600" aria-hidden="true" />
          <h2 className="font-display text-2xl font-bold text-slate-900">Bạn chưa có nhiệm vụ đến hạn hôm nay</h2>
          <p className="text-sm text-slate-600">
            Hãy học thêm từ vựng mới hoặc làm 1 bài thi để hệ thống nạp thẻ SRS &amp; lỗi sai vào Daily Sprint mỗi ngày.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Link href="/vocabulary" className="btn-primary">Học 600 Từ vựng TOEIC</Link>
            <Link href="/exams" className="btn-secondary">Vào Kho đề thi</Link>
          </div>
        </div>
      )}

      {effectiveStage === "done" && totalTasks > 0 && (
        <div className="card mx-auto max-w-xl space-y-4 py-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" aria-hidden="true" />
          <h2 className="font-display text-2xl font-bold text-slate-900">Hoàn thành Daily Sprint!</h2>
          <p className="text-sm text-slate-600">
            Bạn đã ôn <b>{stats.cards}</b> thẻ flashcard, luyện <b>{stats.mistakes}</b> lỗi cũ và đúng <b>{stats.drillsOk}/{stats.drillsTotal}</b> câu điểm yếu.
          </p>
          {finishRes && (
            <div className="inline-flex items-center gap-2 rounded-full bg-accent-50 px-4 py-2 text-sm font-bold text-accent-700">
              <Flame className="h-5 w-5 text-accent-600" aria-hidden="true" />
              Chuỗi học hiện tại: <span className="font-mono tabular-nums">{finishRes.streakDays}</span> ngày
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/dashboard" className="btn-primary"><Zap className="h-4 w-4" aria-hidden="true" /> Về Dashboard</Link>
            <button type="button" onClick={restartSprint} className="btn-secondary">
              <RotateCw className="h-4 w-4" aria-hidden="true" /> Luyện thêm lượt mới
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
