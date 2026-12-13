"use client";
import { useRef, useState } from "react";
import { BookmarkPlus, Check, Loader2 } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Flashcard, Lookup } from "@/types/toeic";

function contextSentence(sel: Selection, word: string): string {
  const node = sel.anchorNode;
  const full = (node?.parentElement?.closest("p,li,div,td")?.textContent ?? node?.textContent ?? "").replace(/\s+/g, " ");
  const parts = full.split(/(?<=[.!?])\s+/);
  const hit = parts.find((s) => s.toLowerCase().includes(word.toLowerCase()));
  return (hit ?? full).slice(0, 300);
}

/** Wrap review passages / transcripts: selecting text shows a "+ Lưu Flashcard" popover. */
export function HighlightToFlashcard({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pop, setPop] = useState<{ x: number; y: number; word: string; ctx: string } | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "saving" | "saved" | "error">("idle");
  const [info, setInfo] = useState<Lookup | null>(null);
  const [msg, setMsg] = useState("");

  const onUp = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !ref.current) return;
    const r = sel.getRangeAt(0);
    if (!ref.current.contains(r.commonAncestorContainer)) return;
    const word = sel.toString().trim();
    if (!word || word.length > 60 || word.split(/\s+/).length > 5) { setPop(null); return; }
    const rect = r.getBoundingClientRect();
    setState("idle"); setInfo(null); setMsg("");
    setPop({ x: rect.left + rect.width / 2, y: rect.bottom + 8, word, ctx: contextSentence(sel, word) });
  };

  const lookup = async () => {
    if (!pop) return;
    setState("loading");
    try {
      const r = await api.get<Lookup>(`/flashcards/lookup?word=${encodeURIComponent(pop.word)}`);
      setInfo(r); setState("ready");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Lỗi tra từ"); setState("error"); }
  };

  const save = async () => {
    if (!pop || !info) return;
    setState("saving");
    try {
      await api.post<Flashcard>("/flashcards", {
        word: info.word || pop.word, phonetic: info.phonetic ?? undefined, meaning: info.meaningVi,
        contextSentence: pop.ctx,
      });
      setState("saved");
      setTimeout(() => setPop(null), 1200);
    } catch (e) {
      setMsg(e instanceof ApiError && (e.data as { error?: string })?.error === "FREE_LIMIT"
        ? "Đã đạt giới hạn 100 thẻ của gói Free." : e instanceof Error ? e.message : "Lỗi lưu thẻ");
      setState("error");
    }
  };

  return (
    <div ref={ref} onMouseUp={onUp} className={className}>
      {children}
      {pop && (
        <div className="fixed z-50 w-64 -translate-x-1/2 rounded-xl border border-slate-200 bg-white p-3 text-sm shadow-xl"
          style={{ left: Math.min(Math.max(140, pop.x), (typeof window !== "undefined" ? window.innerWidth : 800) - 140), top: pop.y }}
          onMouseDown={(e) => e.stopPropagation()}>
          <div className="mb-2 font-semibold text-slate-900">“{pop.word}”</div>
          {state === "idle" && (
            <button onClick={lookup} className="btn-primary w-full"><BookmarkPlus className="h-4 w-4" /> + Lưu Flashcard</button>
          )}
          {state === "loading" && <div className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Đang tra từ…</div>}
          {(state === "ready" || state === "saving") && info && (
            <div className="space-y-2">
              <div className="text-slate-600">{info.phonetic && <span className="mr-2 text-slate-400">{info.phonetic}</span>}{info.partOfSpeech && <i>({info.partOfSpeech})</i>}</div>
              <div className="font-medium text-brand-700">{info.meaningVi}</div>
              {info.exampleNoteVi && <div className="text-xs text-slate-500">{info.exampleNoteVi}</div>}
              <div className="rounded-lg bg-slate-50 p-2 text-xs italic text-slate-500">{pop.ctx}</div>
              <button onClick={save} disabled={state === "saving"} className="btn-teal w-full">Lưu vào bộ thẻ</button>
            </div>
          )}
          {state === "saved" && <div className="flex items-center gap-2 text-teal-700"><Check className="h-4 w-4" /> Đã lưu flashcard!</div>}
          {state === "error" && <div className="text-rose-600">{msg}</div>}
          <button onClick={() => setPop(null)} className="mt-2 text-xs text-slate-400 hover:text-slate-600">Đóng</button>
        </div>
      )}
    </div>
  );
}
