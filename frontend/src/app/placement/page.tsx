"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Compass, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { ErrorBox, PageHeader } from "@/components/ui";
import { QuickQuestion } from "@/components/QuickQuestion";
import { Radar7PartsChart } from "@/components/Charts";
import { errMsg } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { PlacementAnswerResult, PlacementQuestion, PlacementResult, PlacementStart, User } from "@/types/toeic";

export default function PlacementPage() {
  const [phase, setPhase] = useState<"intro" | "run" | "result">("intro");
  const [attemptId, setAttemptId] = useState<string | number>("");
  const [q, setQ] = useState<PlacementQuestion | null>(null);
  const [answered, setAnswered] = useState(0);
  const [total, setTotal] = useState(14);
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<PlacementResult | null>(null);
  const t0 = useRef(Date.now());

  const wrap = async (fn: () => Promise<void>) => {
    setBusy(true); setErr("");
    try { await fn(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };

  const complete = (id: string | number) => wrap(async () => {
    const r = await api.post<PlacementResult>(`/placement/${id}/complete`);
    setResult(r); setPhase("result");
    try {
      const u = await api.get<User>("/users/me");
      useAuthStore.getState().setUser(u);
    } catch { /* ignore */ }
  });

  const start = () => wrap(async () => {
    const r = await api.post<PlacementStart>("/placement/start");
    setAttemptId(r.attemptId); setQ(r.question); setAnswered(r.answered); setTotal(r.total);
    setSel(null); t0.current = Date.now(); setPhase("run");
  });

  const submit = () => {
    if (!q || !sel) return;
    void wrap(async () => {
      const r = await api.post<PlacementAnswerResult>(`/placement/${attemptId}/answer`, {
        questionId: q.id, selectedOption: sel, timeSpentSec: Math.round((Date.now() - t0.current) / 1000),
      });
      setAnswered(r.answered);
      if (r.done || !r.question) { setQ(null); await complete(attemptId); return; }
      setQ(r.question); setSel(null); t0.current = Date.now();
    });
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Placement 15 phút" subtitle="14 câu thích ứng – mỗi Part 2 câu – để xác định trình độ." />
      {err && <div className="mb-4"><ErrorBox error={err} /></div>}

      {phase === "intro" && (
        <div className="card text-center">
          <Compass className="mx-auto mb-3 h-12 w-12 text-brand-600" />
          <p className="mb-5 text-slate-600">Độ khó câu tiếp theo sẽ thay đổi theo câu trả lời của bạn. Kết quả gồm điểm ước lượng, radar 7 Part, điểm yếu và lộ trình 30 ngày.</p>
          <button className="btn-primary px-6 py-3" onClick={start} disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Bắt đầu</button>
        </div>
      )}

      {phase === "run" && q && (
        <div className="card">
          <div className="mb-4">
            <div className="mb-1 flex justify-between text-sm text-slate-500"><span>Câu {Math.min(answered + 1, total)}/{total}</span><span>{Math.round((answered / total) * 100)}%</span></div>
            <div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-gradient-to-r from-brand-500 to-teal-400 transition-all" style={{ width: `${(answered / total) * 100}%` }} /></div>
          </div>
          <QuickQuestion key={String(q.id)} content={q.content} options={q.options} passageHtml={q.passageHtml} imageUrl={q.imageUrl} imageUrls={q.imageUrls}
            audioUrl={q.audioUrl} transcript={q.transcriptForVoice} partNumber={q.partNumber} selected={sel} onSelect={setSel} />
          <div className="mt-5 flex justify-end">
            <button className="btn-primary" disabled={!sel || busy} onClick={submit}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} {answered + 1 >= total ? "Hoàn thành" : "Câu tiếp"}</button>
          </div>
        </div>
      )}
      {phase === "run" && !q && busy && <div className="py-10 text-center text-slate-500">Đang phân tích kết quả…</div>}

      {phase === "result" && result && (
        <div className="space-y-6">
          <div className="card bg-gradient-to-br from-brand-600 to-teal-500 text-white">
            <div className="text-sm text-white/80">Điểm ước lượng</div>
            <div className="text-5xl font-extrabold">{result.estimatedTotal}<span className="text-xl text-white/70"> /990</span></div>
            <div className="mt-1 font-semibold">{result.bandLabel}</div>
            <div className="mt-3 flex gap-6 text-sm"><span>Listening: <b>{result.estimatedListening}</b></span><span>Reading: <b>{result.estimatedReading}</b></span></div>
          </div>
          <div className="card"><h3 className="mb-2 font-bold">Radar 7 Part</h3><Radar7PartsChart data={result.radar} /></div>
          <div className="card">
            <h3 className="mb-3 font-bold">Điểm yếu nổi bật</h3>
            <ul className="space-y-2">{result.topWeaknesses.map((w, i) => <li key={i} className="rounded-xl bg-rose-50 p-3 text-sm"><b>Part {w.part} – {w.label}:</b> {w.reason}</li>)}</ul>
          </div>
          <div className="card">
            <h3 className="mb-3 font-bold">Lộ trình 30 ngày</h3>
            <div className="space-y-3">{result.roadmap30Days.map((d, i) => (
              <div key={i} className="flex gap-3">
                <div className="flex h-10 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-xs font-bold text-brand-700">Ngày {d.day}</div>
                <div><div className="font-semibold">{d.focus}</div><ul className="list-inside list-disc text-sm text-slate-600">{d.tasks.map((t, j) => <li key={j}>{t}</li>)}</ul></div>
              </div>))}</div>
          </div>
          <div className="text-center"><Link href="/dashboard" className="btn-primary">Về Dashboard</Link></div>
        </div>
      )}
    </div>
  );
}
