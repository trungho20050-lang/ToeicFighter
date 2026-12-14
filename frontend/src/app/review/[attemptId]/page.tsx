"use client";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, XCircle, Languages, Flag, MessageSquareText } from "lucide-react";
import { api } from "@/lib/api";
import { useChatStore } from "@/stores/chatStore";
import { ErrorBox, PageHeader, Spinner, Stat } from "@/components/ui";
import { PaceTrackerChart, Radar7PartsChart } from "@/components/Charts";
import { AudioPlayer } from "@/components/AudioPlayer";
import { ExamMediaImage } from "@/components/ExamMediaImage";
import { HighlightToFlashcard } from "@/components/HighlightToFlashcard";
import { AiTrapExplanationCard } from "@/components/AiTrapExplanationCard";
import { cn, LETTERS } from "@/lib/utils";
import { PART_LABELS, type Pace, type ReviewGroup, type ReviewPayload } from "@/types/toeic";

const BENCH: Record<number, number> = { 1: 15, 2: 10, 3: 25, 4: 25, 5: 30, 6: 40, 7: 65 };
type Tab = "overview" | "pace" | "detail";

function GroupReview({ g, partNumber, onlyWrong }: { g: ReviewGroup; partNumber: number; onlyWrong: boolean }) {
  const seek = useRef<((ms: number) => void) | null>(null);
  const [line, setLine] = useState<number | null>(null);
  const [showTr, setShowTr] = useState<Record<string, boolean>>({});
  const openWithPrompt = useChatStore((s) => s.openWithPrompt);
  const qs = onlyWrong ? g.questions.filter((q) => !q.isCorrect) : g.questions;
  if (qs.length === 0) return null;
  const hasAudio = !!g.audioUrl || (g.transcript?.length ?? 0) > 0;
  return (
    <div className="card space-y-4">
      {hasAudio && g.audioUrl !== undefined && (
        <AudioPlayer src={g.audioUrl} transcript={g.transcript} accent={g.accent} onLine={setLine} seekRef={seek} />
      )}
      {(g.imageUrl || (g.imageUrls && g.imageUrls.length > 0)) && (
        <ExamMediaImage imageUrl={g.imageUrl} imageUrls={g.imageUrls} partNumber={partNumber} compact />
      )}
      <HighlightToFlashcard className="space-y-4">
        {g.transcript && g.transcript.length > 0 && (
          <div className="rounded-xl bg-slate-50 p-3 text-sm">
            <div className="mb-1 text-xs font-semibold uppercase text-slate-500">Transcript (bấm để nghe lại · bôi đen từ để lưu flashcard)</div>
            {g.transcript.map((t, i) => (
              <p key={i} onClick={() => t.startMs !== undefined && seek.current?.(t.startMs)}
                className={cn("cursor-pointer rounded px-1.5 py-1 hover:bg-white", line === i && "bg-yellow-100")}>
                <b className="text-brand-700">{t.speaker}:</b> {t.text}
              </p>
            ))}
          </div>
        )}
        {g.passageHtml && <div className="passage rounded-xl bg-slate-50 p-3 text-sm" dangerouslySetInnerHTML={{ __html: g.passageHtml }} />}
      </HighlightToFlashcard>
      {qs.map((q) => (
        <div key={q.id} className={cn("rounded-xl border p-4", q.isCorrect ? "border-emerald-200" : "border-rose-200")}>
          <div className="mb-2 flex items-start gap-2">
            {q.isCorrect ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />}
            <div className="flex-1">
              <div className="font-medium text-slate-900">Câu {q.orderNo}. {q.content}</div>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                <span>{q.timeSpentSec}s{q.skillTag ? ` · ${q.skillTag}` : ""}</span>
                {q.isFlagged && (
                  <span className="inline-flex items-center gap-0.5 text-amber-600" title="Đã đánh dấu">
                    <Flag className="h-3 w-3 fill-amber-400" aria-hidden="true" /> Đánh dấu
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="space-y-1.5">
            {q.options.map((o, i) => {
              const L = LETTERS[i];
              const correct = L === q.correctOption;
              const chosen = L === q.selectedOption;
              return (
                <div key={L} className={cn("flex gap-2 rounded-lg border px-3 py-2 text-sm",
                  correct ? "border-emerald-300 bg-emerald-50" : chosen ? "border-rose-300 bg-rose-50" : "border-slate-100")}>
                  <b>{L}.</b><span>{o.replace(/^\(?[A-D][).]\s*/, "")}</span>
                  {correct && <span className="ml-auto text-xs font-semibold text-emerald-700">Đáp án đúng</span>}
                  {chosen && !correct && <span className="ml-auto text-xs font-semibold text-rose-700">Bạn chọn</span>}
                </div>
              );
            })}
            {!q.selectedOption && <div className="text-xs italic text-slate-400">Bạn chưa trả lời câu này.</div>}
          </div>
          {q.explanationBase && <div className="mt-3 rounded-lg bg-brand-50 p-3 text-sm text-slate-700"><b>Giải thích:</b> {q.explanationBase}</div>}
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            {q.translationVi && (
              <button type="button" className="flex cursor-pointer items-center gap-1 text-xs font-medium text-brand-600 hover:underline" onClick={() => setShowTr({ ...showTr, [q.id]: !showTr[q.id] })}>
                <Languages className="h-3.5 w-3.5" aria-hidden="true" /> {showTr[q.id] ? "Ẩn" : "Xem"} bản dịch
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                openWithPrompt(
                  `Giải thích chi tiết câu ${q.orderNo} (Part ${q.partNumber}) giúp mình: vì sao chọn (${q.correctOption}) và cách tránh bẫy?`,
                  {
                    questionId: q.id,
                    partNumber: q.partNumber,
                    questionContent: q.content,
                    options: q.options,
                    correctOption: q.correctOption,
                    chosenOption: q.selectedOption,
                    passageSnippet: g.passageHtml ? g.passageHtml.replace(/<[^>]+>/g, " ").trim().slice(0, 400) : null,
                  },
                  true,
                )
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
            >
              <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" /> Hỏi AI về câu này
            </button>
          </div>
          {q.translationVi && showTr[q.id] && (
            <p className="mt-1.5 rounded-lg bg-slate-50 p-2 text-sm text-slate-600">{q.translationVi}</p>
          )}
          {!q.isCorrect && (
            <div className="mt-3">
              <AiTrapExplanationCard questionId={q.id} chosenOption={q.selectedOption ?? ""} initial={q.aiExplanation} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function ReviewPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [onlyWrong, setOnlyWrong] = useState(false);
  const q = useQuery({
    queryKey: ["review", attemptId],
    queryFn: async () => {
      const r = await api.get<ReviewPayload | { status: string }>(`/attempts/${attemptId}`);
      if (r.status !== "SUBMITTED") { router.replace(`/exam/${attemptId}`); throw new Error("Bài làm chưa nộp"); }
      return r as ReviewPayload;
    },
  });
  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox error={q.error} />;
  const r = q.data;
  const scored = r.totalScore !== null && r.totalScore !== undefined;
  const acc = r.totalCount ? Math.round((r.correctCount / r.totalCount) * 100) : 0;
  const radar = r.partStats.map((p) => ({ part: p.partNumber, label: PART_LABELS[p.partNumber], score: p.total ? (p.correct / p.total) * 100 : 0 }));
  const pace: Pace["parts"] = r.partStats.map((p) => {
    const slow = (p.partNumber === 5 && p.avgSec > 30) || (p.partNumber === 7 && p.avgSec > 65) || p.avgSec > BENCH[p.partNumber] * 1.3;
    return {
      part: p.partNumber, avgSec: p.avgSec, benchmarkSec: BENCH[p.partNumber],
      status: p.total === 0 ? "NO_DATA" : slow ? "SLOW" : "OK",
      warning: slow ? `Trung bình ${Math.round(p.avgSec)}s/câu, chuẩn ~${BENCH[p.partNumber]}s` : null,
    };
  });

  return (
    <div>
      <PageHeader title={`Kết quả: ${r.examTitle}`} subtitle={r.mode === "EXAM" ? "Thi thử" : "Luyện tập"}
        action={<button className="btn-secondary" onClick={() => router.push("/exams")}>Về kho đề</button>} />
      <div className="mb-6 flex gap-2 overflow-x-auto">
        {([["overview", "Tổng quan"], ["pace", "Pace"], ["detail", "Chữa chi tiết"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold", tab === k ? "bg-brand-600 text-white" : "bg-white text-slate-600 border border-slate-200")}>{l}</button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {scored ? (
              <>
                <Stat label="Tổng điểm" value={<>{r.totalScore}<span className="text-lg text-slate-400">/990</span></>} accent="text-brand-700" />
                <Stat label="Listening" value={r.listenScore ?? "—"} hint={`${r.listenCorrect}/${r.listenTotal} câu đúng`} accent="text-teal-600" />
                <Stat label="Reading" value={r.readScore ?? "—"} hint={`${r.readCorrect}/${r.readTotal} câu đúng`} accent="text-teal-600" />
              </>
            ) : (
              <div className="card sm:col-span-2 lg:col-span-3"><div className="text-sm text-slate-500">Chế độ luyện tập không quy đổi điểm 990</div>
                <div className="mt-1 text-3xl font-extrabold text-brand-700">{r.correctCount}/{r.totalCount} đúng</div></div>
            )}
            <Stat label="Độ chính xác" value={`${acc}%`} hint={`${r.correctCount}/${r.totalCount} câu`} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card"><h3 className="mb-2 font-bold">Radar theo Part</h3><Radar7PartsChart data={radar} /></div>
            <div className="card">
              <h3 className="mb-3 font-bold">Thống kê từng Part</h3>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-slate-500"><th className="py-1">Part</th><th>Đúng</th><th>Tỉ lệ</th><th>TB/câu</th></tr></thead>
                <tbody>
                  {r.partStats.map((p) => (
                    <tr key={p.partNumber} className="border-t border-slate-100">
                      <td className="py-2">P{p.partNumber} <span className="text-xs text-slate-400">{PART_LABELS[p.partNumber]}</span></td>
                      <td>{p.correct}/{p.total}</td>
                      <td>{p.total ? Math.round((p.correct / p.total) * 100) : 0}%</td>
                      <td>{Math.round(p.avgSec)}s</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "pace" && <div className="card"><h3 className="mb-3 font-bold">Tốc độ làm bài theo Part (giây/câu)</h3><PaceTrackerChart parts={pace} /></div>}

      {tab === "detail" && (
        <div className="space-y-5">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyWrong} onChange={(e) => setOnlyWrong(e.target.checked)} className="accent-brand-600" /> Chỉ hiện câu sai</label>
          {r.parts.map((p) => (
            <section key={p.partNumber}>
              <h2 className="mb-3 text-lg font-bold text-slate-900">Part {p.partNumber} – {PART_LABELS[p.partNumber]}</h2>
              <div className="space-y-4">{p.groups.map((g) => <GroupReview key={g.id} g={g} partNumber={p.partNumber} onlyWrong={onlyWrong} />)}</div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
