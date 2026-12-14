"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft, ChevronRight, Flag, Send, Strikethrough, Wifi, WifiOff, AlertTriangle, Clock, Grid3x3, Loader2, CheckCircle2,
} from "lucide-react";
import { useExamStore } from "@/stores/examStore";
import { api } from "@/lib/api";
import { AudioPlayer } from "@/components/AudioPlayer";
import { BrandLogo } from "@/components/BrandLogo";
import { ExamMediaImage } from "@/components/ExamMediaImage";
import { HighlightablePassage } from "@/components/HighlightablePassage";
import { Modal } from "@/components/ui";
import { cn, fmtTime, LETTERS, GROUPED_PARTS } from "@/lib/utils";
import type { AttemptPayload, Group, Question } from "@/types/toeic";

interface Flat { q: Question; group: Group; part: number; idx: number }

export function SplitScreenExam({ attempt, onSubmit, submitting }: {
  attempt: AttemptPayload; onSubmit: (auto: boolean) => void; submitting: boolean;
}) {
  const isExam = attempt.mode === "EXAM";
  const store = useExamStore();
  const { answers, online, saving, dirty } = store;

  const flat = useMemo<Flat[]>(() => {
    const out: Flat[] = [];
    for (const p of attempt.parts) for (const g of p.groups) for (const q of g.questions) {
      out.push({ q, group: g, part: p.partNumber, idx: out.length });
    }
    return out;
  }, [attempt]);

  const [idx, setIdx] = useState(0);
  const [strikes, setStrikes] = useState<Record<string, boolean>>({});
  const [reportQ, setReportQ] = useState<Question | null>(null);
  const [reason, setReason] = useState("");
  const [reportMsg, setReportMsg] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const timed = isExam && attempt.durationSec > 0;
  const [left, setLeft] = useState(() => (timed ? store.remainingSec() : 0));
  const startedAt = useRef(Date.now());
  const hl = useRef<Record<string, string>>({});
  const submitted = useRef(false);

  const cur = flat[idx];
  const part = cur?.part ?? 1;
  const split = GROUPED_PARTS.includes(part);
  const groupQs = cur ? cur.group.questions : [];
  const partInfo = attempt.parts.find((p) => p.partNumber === part);

  // silent per-question timer
  const activeId = cur?.q.id;
  useEffect(() => {
    if (!activeId) return;
    const t = setInterval(() => { if (!document.hidden) useExamStore.getState().addTime(activeId, 1); }, 1000);
    return () => clearInterval(t);
  }, [activeId]);

  // countdown + auto-submit
  useEffect(() => {
    const t = setInterval(() => {
      if (!timed) { setLeft(Math.floor((Date.now() - startedAt.current) / 1000)); return; }
      const r = useExamStore.getState().remainingSec();
      setLeft(r);
      if (r <= 0 && !submitted.current) { submitted.current = true; onSubmit(true); }
    }, 1000);
    return () => clearInterval(t);
  }, [onSubmit, timed]);

  // online/offline
  useEffect(() => {
    const on = () => store.setOnline(true);
    const off = () => store.setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // flush on leaving
  useEffect(() => {
    const h = () => { void useExamStore.getState().flush(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  const go = useCallback((n: number) => setIdx(Math.min(flat.length - 1, Math.max(0, n))), [flat.length]);

  // keyboard
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey || reportQ || confirm) return;
      const k = e.key.toUpperCase();
      const c = flat[idx]; if (!c) return;
      if (["A", "B", "C", "D"].includes(k)) {
        const i = LETTERS.indexOf(k);
        if (i < c.q.options.length) {
          const cur = useExamStore.getState().answers[c.q.id]?.selectedOption;
          store.select(c.q.id, cur === k ? null : k);
        }
      } else if (k === "F") store.toggleFlag(c.q.id);
      else if (e.key === "ArrowRight") { e.preventDefault(); go(idx + 1); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); go(idx - 1); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, flat, reportQ, confirm, go]);

  const sendReport = async () => {
    if (!reportQ || !reason.trim()) return;
    try {
      await api.post("/exams/report-question", { questionId: reportQ.id, reason: reason.trim() });
      setReportMsg("Cảm ơn bạn! Báo lỗi đã được gửi.");
      setTimeout(() => { setReportQ(null); setReason(""); setReportMsg(""); }, 1200);
    } catch (e) { setReportMsg(e instanceof Error ? e.message : "Gửi thất bại"); }
  };

  if (!cur) return <div className="p-8 text-center">Đề thi không có câu hỏi.</div>;

  const answered = Object.values(answers).filter((a) => a.selectedOption).length;
  const flagged = Object.values(answers).filter((a) => a.isFlagged).length;
  const urgent = timed && left <= 300;
  const g = cur.group;

  const leftPane = (
    <div className="space-y-4">
      {g.audioUrl && (
        <AudioPlayer key={g.id} src={g.audioUrl} accent={g.accent} lockSpeed={isExam} hotkey />
      )}
      {(g.imageUrl || (g.imageUrls && g.imageUrls.length > 0)) && (
        <ExamMediaImage
          imageUrl={g.imageUrl}
          imageUrls={g.imageUrls}
          partNumber={part}
          alt={`Hình minh họa Part ${part}`}
        />
      )}
      {g.passageHtml && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="mb-2 text-xs text-slate-500">Bôi đen đoạn văn để highlight (vàng / xanh / hồng).</p>
          <HighlightablePassage key={g.id} html={g.passageHtml} initialHtml={hl.current[g.id]} onChange={(h) => { hl.current[g.id] = h; }} />
        </div>
      )}
      {!g.audioUrl && !g.imageUrl && !(g.imageUrls && g.imageUrls.length > 0) && !g.passageHtml && <div className="text-sm text-slate-400">—</div>}
    </div>
  );

  const renderQuestion = (q: Question, active: boolean) => {
    const a = answers[q.id];
    return (
      <div key={q.id} onClick={() => { const i = flat.findIndex((f) => f.q.id === q.id); if (i >= 0) setIdx(i); }}
        className={cn("rounded-2xl border bg-white p-4 transition", active ? "border-brand-400 ring-2 ring-brand-100" : "border-slate-200")}>
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="flex gap-2">
            <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-brand-600 px-1.5 text-sm font-bold text-white">{q.orderNo}</span>
            {q.content && <p className="pt-0.5 font-medium text-slate-900">{q.content}</p>}
          </div>
          <div className="flex shrink-0 gap-1">
            <button title="Đánh dấu xem lại (F)" onClick={(e) => { e.stopPropagation(); store.toggleFlag(q.id); }}
              className={cn("rounded-lg p-1.5 hover:bg-amber-50", a?.isFlagged ? "text-amber-600" : "text-slate-400")}>
              <Flag className={cn("h-4 w-4", a?.isFlagged && "fill-amber-400")} />
            </button>
            <button title="Báo lỗi câu hỏi" onClick={(e) => { e.stopPropagation(); setReportQ(q); }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"><AlertTriangle className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="space-y-2">
          {q.options.map((opt, i) => {
            const L = LETTERS[i];
            const sel = a?.selectedOption === L;
            const struck = strikes[`${q.id}:${L}`];
            return (
              <div key={L} className="flex items-stretch gap-1.5">
                <button
                  onClick={(e) => { e.stopPropagation(); store.select(q.id, sel ? null : L); }}
                  className={cn("flex flex-1 items-start gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                    sel ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-brand-300 hover:bg-slate-50")}>
                  <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    sel ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600")}>{L}</span>
                  <span className={cn("pt-0.5", struck && "text-slate-400 line-through")}>{opt.replace(/^\(?[A-D][).]\s*/, "")}</span>
                </button>
                <button title="Gạch bỏ đáp án" onClick={(e) => { e.stopPropagation(); setStrikes((s) => ({ ...s, [`${q.id}:${L}`]: !s[`${q.id}:${L}`] })); }}
                  className={cn("rounded-xl border px-2", struck ? "border-slate-400 bg-slate-100 text-slate-700" : "border-slate-200 text-slate-400 hover:bg-slate-50")}>
                  <Strikethrough className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const palette = (
    <div className="space-y-3">
      {attempt.parts.map((p) => (
        <div key={p.partNumber}>
          <div className="mb-1 text-xs font-semibold uppercase text-slate-500">Part {p.partNumber}</div>
          <div className="flex flex-wrap gap-1.5">
            {flat.filter((f) => f.part === p.partNumber).map((f) => {
              const a = answers[f.q.id];
              return (
                <button key={f.q.id} onClick={() => { setIdx(f.idx); setPaletteOpen(false); }}
                  className={cn("relative h-8 w-8 rounded-lg border text-xs font-semibold",
                    f.idx === idx ? "border-brand-600 bg-brand-600 text-white"
                      : a?.selectedOption ? "border-teal-300 bg-teal-100 text-teal-800" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50")}>
                  {f.q.orderNo}
                  {a?.isFlagged && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-3 border-t pt-2 text-xs text-slate-500">
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-teal-200" />Đã làm</span>
        <span><i className="mr-1 inline-block h-2.5 w-2.5 rounded bg-amber-400" />Đánh dấu</span>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen flex-col bg-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <BrandLogo variant="icon" theme="light" size="sm" />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">{attempt.examTitle}</div>
            <div className="text-xs text-slate-500">{isExam ? "Chế độ Thi thử" : "Chế độ Luyện tập"} · Part {part}: {partInfo?.instruction ? "" : ""}Câu {cur.q.orderNo}/{flat.length}</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className={cn("badge", online ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700")}>
            {online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {online ? (saving ? "Đang lưu…" : dirty ? "Chờ lưu" : "Đã lưu") : "Offline – lưu cục bộ"}
          </span>
          <span className={cn("flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-mono text-lg font-bold",
            urgent ? "bg-rose-100 text-rose-700" : "bg-slate-100 text-slate-800")}>
            <Clock className="h-4 w-4" /> {timed ? fmtTime(left) : `${fmtTime(left)} (đã làm)`}
          </span>
          <button onClick={() => setPaletteOpen(!paletteOpen)} className="btn-secondary lg:hidden"><Grid3x3 className="h-4 w-4" /></button>
          <button onClick={() => setConfirm(true)} disabled={submitting} className="btn-primary">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Nộp bài
          </button>
        </div>
      </header>

      {partInfo?.instruction && (
        <div className="border-b border-indigo-100 bg-brand-50 px-4 py-1.5 text-xs text-brand-800">
          <b>Part {part}:</b> {partInfo.instruction}
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1 overflow-y-auto p-4">
          {split ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="lg:sticky lg:top-0 lg:max-h-[calc(100vh-190px)] lg:self-start lg:overflow-y-auto">{leftPane}</div>
              <div className="space-y-3">{groupQs.map((q) => renderQuestion(q, q.id === cur.q.id))}</div>
            </div>
          ) : (
            <div className="mx-auto max-w-2xl space-y-4">
              {leftPane}
              {renderQuestion(cur.q, true)}
            </div>
          )}
        </div>
        <aside className={cn("w-64 shrink-0 overflow-y-auto border-l border-slate-200 bg-white p-4",
          paletteOpen ? "fixed inset-y-0 right-0 z-40 block shadow-2xl" : "hidden lg:block")}>
          <div className="mb-3 text-sm font-bold">Bảng câu hỏi</div>
          <div className="mb-3 text-xs text-slate-500">Đã làm {answered}/{flat.length} · Đánh dấu {flagged}</div>
          {palette}
          <p className="mt-4 text-[11px] leading-relaxed text-slate-400">Phím tắt: A/B/C/D chọn đáp án · F đánh dấu · ←/→ chuyển câu · Space phát/dừng audio</p>
        </aside>
      </div>

      <footer className="flex items-center justify-between border-t border-slate-200 bg-white px-4 py-2.5">
        <button onClick={() => go(idx - 1)} disabled={idx === 0} className="btn-secondary"><ChevronLeft className="h-4 w-4" /> Câu trước</button>
        <span className="text-sm text-slate-500">{idx + 1} / {flat.length}</span>
        <button onClick={() => go(idx + 1)} disabled={idx === flat.length - 1} className="btn-secondary">Câu sau <ChevronRight className="h-4 w-4" /></button>
      </footer>

      <Modal open={!!reportQ} onClose={() => setReportQ(null)} title={`Báo lỗi câu ${reportQ?.orderNo ?? ""}`}>
        <textarea className="input h-28" placeholder="Mô tả lỗi (đáp án sai, audio lỗi, nội dung khó hiểu…)" value={reason} onChange={(e) => setReason(e.target.value)} />
        {reportMsg && <p className="mt-2 text-sm text-slate-600">{reportMsg}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-secondary" onClick={() => setReportQ(null)}>Hủy</button>
          <button className="btn-primary" disabled={!reason.trim()} onClick={sendReport}>Gửi báo lỗi</button>
        </div>
      </Modal>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Nộp bài?">
        <div className="space-y-2 text-sm text-slate-700">
          <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-teal-600" /> Đã trả lời {answered}/{flat.length} câu.</p>
          {flat.length - answered > 0 && <p className="text-amber-700">Còn {flat.length - answered} câu chưa làm.</p>}
          {flagged > 0 && <p className="text-amber-700">Có {flagged} câu đang đánh dấu xem lại.</p>}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button className="btn-secondary" onClick={() => setConfirm(false)}>Làm tiếp</button>
          <button className="btn-primary" onClick={() => { submitted.current = true; setConfirm(false); onSubmit(false); }}>Nộp bài</button>
        </div>
      </Modal>
    </div>
  );
}
