"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookX, CheckCircle2, Sparkles, RotateCcw, ShieldAlert } from "lucide-react";
import { api } from "@/lib/api";
import { AiTrapExplanationCard } from "@/components/AiTrapExplanationCard";
import { QuickQuestion } from "@/components/QuickQuestion";
import { Empty, ErrorBox, PageHeader, Spinner } from "@/components/ui";
import { PART_LABELS, type MistakeItem } from "@/types/toeic";
import { cn } from "@/lib/utils";

const TRAP_OPTIONS: [string, string][] = [
  ["", "Tất cả dạng bẫy"],
  ["HOMOPHONE", "Bẫy đồng âm"],
  ["WORD_FORM", "Bẫy từ loại"],
  ["PARAPHRASE", "Bẫy paraphrase"],
  ["TENSE_VOICE", "Bẫy thì/thể"],
  ["PREPOSITION", "Bẫy giới từ"],
  ["DISTRACTOR_KEYWORD", "Bẫy từ khóa nhiễu"],
  ["SIMILAR_SOUND", "Bẫy âm gần giống"],
  ["WRONG_SPEAKER", "Bẫy nhầm người nói"],
  ["NOT_MENTIONED", "Không được đề cập"],
  ["CONJUNCTION", "Bẫy liên từ"],
  ["VOCAB_COLLOCATION", "Bẫy từ vựng/collocation"],
];

export default function MistakesPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"due" | "all" | "mastered">("due");
  const [part, setPart] = useState<string>("");
  const [trapType, setTrapType] = useState<string>("");
  const [practiceId, setPracticeId] = useState<string | number | null>(null);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, { isCorrect: boolean; correctOption: string; masteryLevel: number }>>({});
  const [openAi, setOpenAi] = useState<Record<string, boolean>>({});

  const params = new URLSearchParams({ filter });
  if (part) params.set("part", part);
  if (trapType) params.set("trapType", trapType);

  const q = useQuery({
    queryKey: ["mistakes", filter, part, trapType],
    queryFn: () => api.get<MistakeItem[]>(`/mistakes/review-queue?${params.toString()}`),
  });

  const checkMut = useMutation({
    mutationFn: ({ id, selectedOption }: { id: string | number; selectedOption: string }) =>
      api.post<{ isCorrect: boolean; correctOption: string; masteryLevel: number; nextReviewAt: string }>(
        `/mistakes/${id}/practice-check`,
        { selectedOption }
      ),
    onSuccess: (res, vars) => {
      setChecked((s) => ({ ...s, [String(vars.id)]: res }));
      void qc.invalidateQueries({ queryKey: ["mistakes"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sổ tay lỗi sai thông minh"
        subtitle="Tự động thu thập câu sai từ bài thi và lên lịch luyện bù theo mức độ thành thạo."
      />

      <div className="card flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl bg-slate-100 p-1">
          {([
            ["due", "Cần ôn ngay"],
            ["all", "Tất cả"],
            ["mastered", "Đã thành thạo"],
          ] as const).map(([k, lbl]) => (
            <button key={k} onClick={() => setFilter(k)}
              className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold transition",
                filter === k ? "bg-white text-brand-700 shadow-sm" : "text-slate-600 hover:text-slate-900")}>
              {lbl}
            </button>
          ))}
        </div>

        <select value={part} onChange={(e) => setPart(e.target.value)} className="input w-auto min-w-[160px]">
          <option value="">Tất cả 7 Part</option>
          {[1, 2, 3, 4, 5, 6, 7].map((p) => (
            <option key={p} value={p}>Part {p} – {PART_LABELS[p]}</option>
          ))}
        </select>

        <select value={trapType} onChange={(e) => setTrapType(e.target.value)} className="input w-auto min-w-[200px]">
          {TRAP_OPTIONS.map(([val, lbl]) => (
            <option key={val} value={val}>{lbl}</option>
          ))}
        </select>
      </div>

      {q.isLoading && <Spinner />}
      {q.isError && <ErrorBox error={q.error} />}
      {q.data && q.data.length === 0 && (
        <Empty>
          <BookX className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          Không có câu lỗi nào trong mục này. Làm bài thi hoặc chuyển bộ lọc để xem thêm!
        </Empty>
      )}

      <div className="space-y-4">
        {q.data?.map((m) => {
          const idKey = String(m.id);
          const isPracticing = practiceId === m.id;
          const res = checked[idKey];
          const sel = picked[idKey] ?? null;
          const showAi = openAi[idKey] || !!m.aiExplanation;

          return (
            <div key={idKey} className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge bg-brand-100 text-brand-700">Part {m.partNumber}</span>
                  <span className="badge bg-rose-100 text-rose-700"><ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> {m.trapNameVi}</span>
                  <span className={cn("badge", m.masteryLevel >= 5 ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800")}>
                    Thành thạo: {m.masteryLevel}/5
                  </span>
                  {m.isDue && <span className="badge bg-indigo-100 text-indigo-700">Đến hạn ôn</span>}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setOpenAi((s) => ({ ...s, [idKey]: !s[idKey] }))} className="btn-secondary text-xs">
                    <Sparkles className="h-3.5 w-3.5" /> {showAi ? "Ẩn phân tích AI" : "AI Giải thích bẫy"}
                  </button>
                  <button onClick={() => setPracticeId(isPracticing ? null : m.id)} className="btn-primary text-xs">
                    <RotateCcw className="h-3.5 w-3.5" /> {isPracticing ? "Thu gọn" : "Làm lại ngay"}
                  </button>
                </div>
              </div>

              {!isPracticing ? (
                <div className="space-y-2 text-sm">
                  <p className="font-medium text-slate-900">{m.question.content || "(Câu hỏi nghe Part " + m.partNumber + ")"}</p>
                  <p className="text-xs text-slate-500">
                    Lần trước bạn chọn: <b className="text-rose-600">{m.chosenOption || "Bỏ trống"}</b>
                    {m.nextReviewAt && ` · Lịch ôn tiếp theo: ${new Date(m.nextReviewAt).toLocaleDateString("vi-VN")}`}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <QuickQuestion
                    content={m.question.content}
                    options={m.question.options}
                    passageHtml={m.question.passageHtml}
                    imageUrl={m.question.imageUrl}
                    imageUrls={m.question.imageUrls}
                    audioUrl={m.question.audioUrl}
                    partNumber={m.partNumber}
                    selected={sel}
                    correct={res?.correctOption ?? null}
                    disabled={!!res}
                    onSelect={(opt) => setPicked((s) => ({ ...s, [idKey]: opt }))}
                  />
                  {!res ? (
                    <button
                      disabled={!sel || checkMut.isPending}
                      onClick={() => sel && checkMut.mutate({ id: m.id, selectedOption: sel })}
                      className="btn-teal">
                      Kiểm tra đáp án
                    </button>
                  ) : (
                    <div className={cn("flex items-center gap-2 rounded-xl p-3 text-sm font-medium",
                      res.isCorrect ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800")}>
                      <CheckCircle2 className="h-4 w-4" />
                      {res.isCorrect
                        ? `Chính xác! Độ thành thạo tăng lên ${res.masteryLevel}/5.`
                        : `Chưa đúng (đáp án đúng là ${res.correctOption}). Đã đặt lại lịch ôn sau 1 ngày.`}
                    </div>
                  )}
                </div>
              )}

              {showAi && (
                <AiTrapExplanationCard
                  questionId={String(m.questionId)}
                  chosenOption={m.chosenOption ?? ""}
                  initial={m.aiExplanation}
                  autoLoad={openAi[idKey] && !m.aiExplanation}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
