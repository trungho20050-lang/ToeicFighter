"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Clock, Crown, FileText, Lock, Play, RotateCcw } from "lucide-react";
import { ApiError, api } from "@/lib/api";
import { isUserPro } from "@/lib/proLimits";
import { useAuthStore } from "@/stores/authStore";
import { PageHeader, Spinner, ErrorBox, Modal, Empty } from "@/components/ui";
import { cn } from "@/lib/utils";
import { PART_LABELS, type AttemptPayload, type ExamSummary, type Mode } from "@/types/toeic";

export default function ExamsPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const pro = isUserPro(user);
  const exams = useQuery({ queryKey: ["exams"], queryFn: () => api.get<ExamSummary[]>("/exams") });
  const active = useQuery({ queryKey: ["active-attempt"], queryFn: async () => (await api.get<AttemptPayload | undefined>("/attempts/active")) ?? null });
  const [sel, setSel] = useState<ExamSummary | null>(null);
  const [mode, setMode] = useState<Mode>("EXAM");
  const [parts, setParts] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);

  const start = useMutation({
    mutationFn: () => api.post<AttemptPayload>("/attempts/start", {
      examId: sel!.id, mode, parts: mode === "PRACTICE" ? parts : undefined,
    }),
    onSuccess: (a) => router.push(`/exam/${a.id}`),
  });

  const toggle = (p: number) => setParts((x) => (x.includes(p) ? x.filter((i) => i !== p) : [...x, p].sort()));
  const a = active.data;

  return (
    <div>
      <PageHeader title="Kho đề" subtitle="Thi thử đủ thời gian hoặc luyện tập theo từng Part." />
      {a && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <div>
            <div className="font-semibold text-amber-900">Bạn đang làm dở: {a.examTitle}</div>
            <div className="text-sm text-amber-700">{a.mode === "EXAM" ? "Thi thử" : "Luyện tập"}{a.mode === "EXAM" && a.remainingSec > 0 ? ` · còn ${Math.floor(a.remainingSec / 60)} phút` : ""}</div>
          </div>
          <button className="btn-primary" onClick={() => router.push(`/exam/${a.id}`)}><RotateCcw className="h-4 w-4" /> Tiếp tục làm bài</button>
        </div>
      )}
      {exams.isLoading && <Spinner />}
      {exams.isError && <ErrorBox error={exams.error} />}
      {exams.data?.length === 0 && <Empty>Chưa có đề nào.</Empty>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {exams.data?.map((e) => {
          const examPro = Boolean(e.isPro);
          const locked = examPro && !pro;
          return (
            <div key={e.id} className="card flex flex-col">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="badge bg-brand-100 text-brand-700">{e.type}</span>
                  {examPro && (
                    <span className="badge bg-accent-100 text-accent-700">
                      <Crown className="mr-1 h-3 w-3" aria-hidden="true" /> PRO
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-400">{e.code}</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900">{e.title}</h3>
              <div className="mt-2 flex gap-4 text-sm text-slate-500">
                <span className="flex items-center gap-1"><FileText className="h-4 w-4" />{e.totalQuestions} câu</span>
                <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{Math.round(e.durationSec / 60)} phút</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {Object.entries(e.partCounts).map(([p, n]) => <span key={p} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">P{p}: {n}</span>)}
              </div>
              {locked ? (
                <Link href="/pricing" className="btn-accent mt-auto w-full justify-center" style={{ marginTop: 16 }}>
                  <Lock className="h-4 w-4" aria-hidden="true" /> Mở khóa với gói PRO
                </Link>
              ) : (
                <button className="btn-primary mt-auto w-full" style={{ marginTop: 16 }} onClick={() => { setSel(e); setMode("EXAM"); setParts([1, 2, 3, 4, 5, 6, 7]); start.reset(); }}>
                  <Play className="h-4 w-4" /> Làm bài
                </button>
              )}
            </div>
          );
        })}
      </div>

      <Modal open={!!sel} onClose={() => setSel(null)} title={sel?.title ?? ""} wide>
        <div className="mb-4 grid grid-cols-2 gap-3">
          {([["EXAM", "Thi thử", "Tính giờ, khóa tốc độ audio, có điểm 990"], ["PRACTICE", "Luyện tập", "Không giới hạn giờ, chọn Part, đổi tốc độ audio"]] as const).map(([m, t, d]) => (
            <button key={m} onClick={() => setMode(m)} className={cn("rounded-xl border p-3 text-left", mode === m ? "border-brand-500 bg-brand-50" : "border-slate-200")}>
              <div className="font-semibold">{t}</div><div className="text-xs text-slate-500">{d}</div>
            </button>
          ))}
        </div>
        {mode === "PRACTICE" && (
          <div className="mb-4">
            <div className="label">Chọn Part</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                <label key={p} className={cn("flex cursor-pointer items-center gap-2 rounded-xl border p-2 text-sm", parts.includes(p) ? "border-teal-400 bg-teal-50" : "border-slate-200")}>
                  <input type="checkbox" checked={parts.includes(p)} onChange={() => toggle(p)} className="accent-teal-600" />
                  Part {p} – {PART_LABELS[p]} <span className="ml-auto text-xs text-slate-400">{sel?.partCounts[String(p)] ?? 0} câu</span>
                </label>
              ))}
            </div>
          </div>
        )}
        {start.isError && (
          start.error instanceof ApiError &&
          start.error.status === 403 &&
          typeof start.error.data === "object" &&
          start.error.data !== null &&
          (start.error.data as { code?: string }).code === "PRO_REQUIRED" ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
              <div className="font-semibold">{start.error.message}</div>
              <Link href="/pricing" className="btn-accent inline-flex py-1.5 text-xs">
                <Crown className="h-3.5 w-3.5" aria-hidden="true" /> Nâng cấp PRO ngay
              </Link>
            </div>
          ) : (
            <ErrorBox error={start.error} />
          )
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-secondary" onClick={() => setSel(null)}>Hủy</button>
          <button className="btn-primary" disabled={start.isPending || (mode === "PRACTICE" && parts.length === 0)} onClick={() => start.mutate()}>
            {start.isPending ? "Đang tạo…" : "Bắt đầu"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
