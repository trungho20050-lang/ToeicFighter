"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Zap, CheckCircle2, Flame, ArrowRight, RotateCw } from "lucide-react";
import { api } from "@/lib/api";
import { QuickQuestion } from "@/components/QuickQuestion";
import { ErrorBox, PageHeader, Spinner } from "@/components/ui";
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

  const reviewCard = useMutation({
    mutationFn: ({ id, quality }: { id: string | number; quality: number }) =>
      api.post(`/flashcards/${id}/review`, { quality }),
  });

  const checkMistake = useMutation({
    mutationFn: ({ id, selectedOption }: { id: string | number; selectedOption: string }) =>
      api.post<{ isCorrect: boolean; correctOption: string }>(`/mistakes/${id}/practice-check`, { selectedOption }),
    onSuccess: (r) => setChecked({ isCorrect: r.isCorrect, correctOption: r.correctOption }),
  });

  const checkDrill = useMutation({
    mutationFn: ({ questionId, selectedOption }: { questionId: string | number; selectedOption: string }) =>
      api.post<{ isCorrect: boolean; correctOption: string; explanationBase: string }>("/daily-sprint/drill-check", { questionId, selectedOption }),
    onSuccess: (r) => setChecked({ isCorrect: r.isCorrect, correctOption: r.correctOption, note: r.explanationBase }),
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
      void qc.invalidateQueries({ queryKey: ["daily-sprint"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox error={q.error} />;
  const sp = q.data;

  // Auto-skip empty stages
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
      if (idx + 1 < sp.flashcards.length) setIdx(idx + 1);
      else { setIdx(0); setStage(sp.mistakes.length ? "mistakes" : sp.drills.length ? "drills" : "done"); }
    } else if (effectiveStage === "mistakes") {
      if (idx + 1 < sp.mistakes.length) setIdx(idx + 1);
      else { setIdx(0); setStage(sp.drills.length ? "drills" : "done"); }
    } else if (effectiveStage === "drills") {
      if (idx + 1 < sp.drills.length) setIdx(idx + 1);
      else completeMut.mutate(nextStats);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Sprint 15 phút"
        subtitle={`Gói bài cá nhân hóa ngày ${sp.date} (~${sp.estimatedMinutes} phút): Từ vựng SRS → Sổ lỗi sai → Luyện điểm yếu.`}
      />

      <div className="grid grid-cols-3 gap-3">
        {[
          ["cards", `1. Flashcard (${sp.flashcards.length})`],
          ["mistakes", `2. Lỗi sai đến hạn (${sp.mistakes.length})`],
          ["drills", `3. Luyện điểm yếu (${sp.drills.length})`],
        ].map(([k, lbl]) => (
          <div key={k} className={cn("rounded-xl border p-3 text-center text-sm font-semibold",
            effectiveStage === k ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-500")}>
            {lbl}
          </div>
        ))}
      </div>

      {sp.completedToday && effectiveStage !== "done" && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          Bạn đã hoàn thành Daily Sprint hôm nay rồi! Bạn vẫn có thể luyện lại để củng cố.
        </div>
      )}

      {effectiveStage === "cards" && sp.flashcards[idx] && (
        <div className="card mx-auto max-w-2xl space-y-5 text-center">
          <div className="text-xs font-semibold text-slate-400">Thẻ {idx + 1} / {sp.flashcards.length}</div>
          <h2 className="text-3xl font-extrabold text-slate-900">{sp.flashcards[idx].word}</h2>
          {sp.flashcards[idx].phonetic && <div className="text-sm text-slate-500">{sp.flashcards[idx].phonetic}</div>}
          {!flipped ? (
            <button onClick={() => setFlipped(true)} className="btn-secondary mx-auto">
              <RotateCw className="h-4 w-4" /> Lật xem nghĩa
            </button>
          ) : (
            <div className="space-y-4 border-t pt-4">
              <div className="text-xl font-bold text-teal-700">{sp.flashcards[idx].meaning}</div>
              {sp.flashcards[idx].contextSentence && (
                <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{sp.flashcards[idx].contextSentence}</p>
              )}
              <div className="flex flex-wrap justify-center gap-2">
                {[[1, "Quên"], [3, "Khó"], [4, "Nhớ"], [5, "Dễ"]].map(([qual, lbl]) => (
                  <button key={String(qual)}
                    onClick={() => {
                      reviewCard.mutate({ id: sp.flashcards[idx].id, quality: Number(qual) });
                      const ns = { ...stats, cards: stats.cards + 1 };
                      setStats(ns);
                      advance(ns);
                    }}
                    className="btn-primary text-xs">
                    {lbl}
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
            <button disabled={!picked || checkMistake.isPending}
              onClick={() => picked && checkMistake.mutate({ id: sp.mistakes[idx].id, selectedOption: picked })}
              className="btn-primary">
              Kiểm tra
            </button>
          ) : (
            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
              <span className={cn("text-sm font-semibold", checked.isCorrect ? "text-emerald-700" : "text-rose-700")}>
                {checked.isCorrect ? "Chuẩn xác!" : `Đáp án đúng là ${checked.correctOption}.`}
              </span>
              <button onClick={() => { const ns = { ...stats, mistakes: stats.mistakes + 1 }; setStats(ns); advance(ns); }} className="btn-teal">
                Tiếp tục <ArrowRight className="h-4 w-4" />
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
            <button disabled={!picked || checkDrill.isPending}
              onClick={() => picked && checkDrill.mutate({ questionId: sp.drills[idx].questionId, selectedOption: picked })}
              className="btn-primary">
              Kiểm tra
            </button>
          ) : (
            <div className="space-y-3 rounded-xl bg-slate-50 p-3">
              <div className={cn("text-sm font-semibold", checked.isCorrect ? "text-emerald-700" : "text-rose-700")}>
                {checked.isCorrect ? "Chính xác!" : `Đáp án đúng: ${checked.correctOption}.`}
              </div>
              {checked.note && <p className="text-sm text-slate-700">{checked.note}</p>}
              <button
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
                {idx + 1 < sp.drills.length ? "Câu tiếp theo" : "Hoàn thành Sprint"} <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {effectiveStage === "done" && (
        <div className="card mx-auto max-w-xl space-y-4 text-center py-8">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
          <h2 className="text-2xl font-extrabold text-slate-900">Hoàn thành Daily Sprint!</h2>
          <p className="text-sm text-slate-600">
            Bạn đã ôn {stats.cards} thẻ flashcard, luyện {stats.mistakes} lỗi cũ và đúng {stats.drillsOk}/{stats.drillsTotal} câu điểm yếu.
          </p>
          {finishRes && (
            <div className="inline-flex items-center gap-2 rounded-full bg-orange-50 px-4 py-2 text-sm font-bold text-orange-600">
              <Flame className="h-5 w-5" /> Chuỗi học hiện tại: {finishRes.streakDays} ngày
            </div>
          )}
          <div className="pt-2">
            <Link href="/dashboard" className="btn-primary"><Zap className="h-4 w-4" /> Về Dashboard</Link>
          </div>
        </div>
      )}
    </div>
  );
}
