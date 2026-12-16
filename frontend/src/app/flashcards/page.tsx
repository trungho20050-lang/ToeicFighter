"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, Plus, Sparkles, Trash2, Volume2, RotateCw, Check, BookOpen, Flame } from "lucide-react";
import { api } from "@/lib/api";
import { AudioPlayer } from "@/components/AudioPlayer";
import { Empty, ErrorBox, Modal, PageHeader, Spinner } from "@/components/ui";
import { useAuthStore } from "@/stores/authStore";
import type { Flashcard, FlashStats, Lookup } from "@/types/toeic";
import { cn } from "@/lib/utils";

const RATING_DEFS = [
  { q: 1, keyHint: "1", label: "Quên (Again)", cls: "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100" },
  { q: 3, keyHint: "2", label: "Khó (Hard)", cls: "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100" },
  { q: 4, keyHint: "3", label: "Nhớ (Good)", cls: "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" },
  { q: 5, keyHint: "4", label: "Rất dễ (Easy)", cls: "border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100" },
];

function previewSm2Interval(q: number, card: Flashcard): string {
  if (q < 3) return "10 phút";
  const reps = card.repetitions;
  const interval = card.intervalDays;
  const ef = Math.max(1.3, card.easeFactor || 2.5);
  let days: number;
  if (q === 3) {
    days = reps === 0 ? 1 : Math.max(1, Math.round(Math.max(interval, 1) * 1.2));
  } else if (q === 4) {
    days = reps === 0 ? 1 : reps === 1 ? 6 : Math.round(Math.max(interval, 1) * ef);
  } else {
    days = reps === 0 ? 4 : Math.max(interval + 2, Math.round(Math.max(interval, 1) * ef * 1.3));
  }
  return `${days} ngày`;
}

export default function FlashcardsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"study" | "deck">("study");
  const [flipped, setFlipped] = useState(false);
  const [openAdd, setOpenAdd] = useState(false);
  const [word, setWord] = useState("");
  const [phonetic, setPhonetic] = useState("");
  const [meaning, setMeaning] = useState("");
  const [contextSentence, setContextSentence] = useState("");
  const [reviewedSession, setReviewedSession] = useState(0);

  const statsQ = useQuery({ queryKey: ["fc-stats"], queryFn: () => api.get<FlashStats>("/flashcards/stats") });
  const dueQ = useQuery({ queryKey: ["fc-due"], queryFn: () => api.get<Flashcard[]>("/flashcards?due=true") });
  const allQ = useQuery({ queryKey: ["fc-all"], queryFn: () => api.get<Flashcard[]>("/flashcards?due=false") });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ["fc-stats"] });
    void qc.invalidateQueries({ queryKey: ["fc-due"] });
    void qc.invalidateQueries({ queryKey: ["fc-all"] });
    void qc.invalidateQueries({ queryKey: ["dashboard"] });
    void qc.invalidateQueries({ queryKey: ["me"] });
  };

  const reviewMut = useMutation({
    mutationFn: ({ id, quality }: { id: string | number; quality: number }) =>
      api.post<Flashcard & { streakDays?: number; studiedToday?: boolean }>(`/flashcards/${id}/review`, { quality }),
    onSuccess: (res) => {
      setFlipped(false);
      setReviewedSession((n) => n + 1);
      if (res.streakDays !== undefined) {
        const { user, setUser } = useAuthStore.getState();
        if (user) {
          setUser({
            ...user,
            streakDays: res.streakDays,
            studiedToday: res.studiedToday ?? true,
            streakAtRisk: false,
          });
        }
      }
      refreshAll();
    },
  });

  const seedMut = useMutation({
    mutationFn: () => api.post<{ added: number }>("/flashcards/seed-starter"),
    onSuccess: refreshAll,
  });

  const lookupMut = useMutation({
    mutationFn: (w: string) => api.get<Lookup>(`/flashcards/lookup?word=${encodeURIComponent(w)}`),
    onSuccess: (r) => {
      if (r.phonetic) setPhonetic(r.phonetic);
      if (r.meaningVi) setMeaning(r.meaningVi);
    },
  });

  const createMut = useMutation({
    mutationFn: () => api.post<Flashcard>("/flashcards", { word, phonetic, meaning, contextSentence }),
    onSuccess: () => {
      setWord(""); setPhonetic(""); setMeaning(""); setContextSentence("");
      setOpenAdd(false);
      refreshAll();
    },
  });

  const delMut = useMutation({
    mutationFn: (id: string | number) => api.del<void>(`/flashcards/${id}`),
    onSuccess: refreshAll,
  });

  const speakWord = (txt: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(txt);
      u.lang = "en-US";
      window.speechSynthesis.speak(u);
    }
  };

  const dueCards = dueQ.data ?? [];
  const current = dueCards[0] ?? null;

  useEffect(() => {
    if (tab !== "study" || openAdd || !current) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (flipped && !reviewMut.isPending) {
        const map: Record<string, number> = { "1": 1, "2": 3, "3": 4, "4": 5 };
        const qVal = map[e.key];
        if (qVal) {
          e.preventDefault();
          reviewMut.mutate({ id: current.id, quality: qVal });
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, openAdd, current, flipped, reviewMut]);

  const totalCardsCount = allQ.data?.length ?? statsQ.data?.total ?? 0;
  const earliestUpcoming = allQ.data
    ?.filter((c) => new Date(c.dueAt).getTime() > Date.now())
    .sort((a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Flashcard SRS Ngữ cảnh"
        subtitle="Ôn tập từ vựng theo thuật toán lặp lại ngắt quãng SM-2 gắn liền câu ví dụ và giữ chuỗi học mỗi ngày."
        action={
          <button onClick={() => setOpenAdd(true)} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" /> Thêm thẻ mới
          </button>
        }
      />

      {statsQ.data && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Tổng số thẻ</div>
            <div className="mt-1.5 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
              {statsQ.data.total}{statsQ.data.limit ? ` / ${statsQ.data.limit}` : " (Pro)"}
            </div>
            {reviewedSession > 0 && (
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-accent-600">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" /> Đã ôn {reviewedSession} thẻ phiên này
              </div>
            )}
          </div>
          <div className="card">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Thẻ đến hạn hôm nay</div>
            <div className="mt-1.5 font-mono text-2xl font-extrabold text-brand-700 tabular-nums">{statsQ.data.due} thẻ</div>
          </div>
          <div className="card flex items-center justify-between">
            <div className="flex w-full rounded-xl bg-slate-100 p-1">
              <button
                onClick={() => setTab("study")}
                className={cn(
                  "flex-1 cursor-pointer rounded-lg py-2 text-sm font-semibold transition",
                  tab === "study" ? "bg-white text-brand-700 shadow-sm" : "text-slate-600 hover:text-slate-900",
                )}
              >
                Ôn tập ({dueCards.length})
              </button>
              <button
                onClick={() => setTab("deck")}
                className={cn(
                  "flex-1 cursor-pointer rounded-lg py-2 text-sm font-semibold transition",
                  tab === "deck" ? "bg-white text-brand-700 shadow-sm" : "text-slate-600 hover:text-slate-900",
                )}
              >
                Kho thẻ ({totalCardsCount})
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "study" && (
        dueQ.isLoading ? <Spinner /> : dueQ.isError ? <ErrorBox error={dueQ.error} /> : !current ? (
          totalCardsCount === 0 ? (
            <Empty>
              <BookOpen className="mx-auto mb-2.5 h-9 w-9 text-brand-600" aria-hidden="true" />
              <div className="font-display text-base font-bold text-slate-900">Kho Flashcard của bạn đang trống</div>
              <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                Nạp nhanh 5 từ vựng TOEIC tần suất cao hoặc chọn từ trực tiếp trong bộ 600 Từ vựng để bắt đầu ôn tập SM-2.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  disabled={seedMut.isPending}
                  onClick={() => seedMut.mutate()}
                  className="btn-primary text-xs"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  {seedMut.isPending ? "Đang nạp…" : "Nạp 5 từ TOEIC 600 mẫu"}
                </button>
                <Link href="/vocabulary" className="btn-secondary text-xs">
                  Mở 600 Từ vựng TOEIC
                </Link>
              </div>
            </Empty>
          ) : (
            <Empty>
              <Check className="mx-auto mb-2 h-8 w-8 text-emerald-500" aria-hidden="true" />
              <div className="font-semibold text-slate-800">
                Bạn đã ôn hết toàn bộ thẻ đến hạn hôm nay!
              </div>
              {earliestUpcoming && (
                <p className="mt-1 text-xs text-slate-500">
                  Thẻ kế tiếp đến hạn vào: <b className="font-mono text-slate-700">{new Date(earliestUpcoming.dueAt).toLocaleString("vi-VN")}</b>
                </p>
              )}
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <Link href="/vocabulary" className="btn-primary text-xs">Thêm từ từ 600 Từ vựng</Link>
                <button type="button" onClick={() => setTab("deck")} className="btn-secondary text-xs">
                  Xem toàn bộ kho thẻ ({totalCardsCount})
                </button>
              </div>
            </Empty>
          )
        ) : (
          <div className="mx-auto max-w-2xl space-y-4">
            <div
              onClick={() => setFlipped(!flipped)}
              className="card cursor-pointer border-2 border-brand-100 p-8 text-center transition hover:border-brand-300"
            >
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Còn {dueCards.length} thẻ đến hạn · Nhấn hoặc bấm <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px]">Space</kbd> để {flipped ? "ẩn" : "lật"}
              </div>
              <div className="flex items-center justify-center gap-3">
                <h2 className="font-display text-3xl font-extrabold text-slate-900">{current.word}</h2>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); speakWord(current.word); }}
                  className="cursor-pointer rounded-full bg-brand-50 p-2 text-brand-700 hover:bg-brand-100"
                  aria-label="Phát âm"
                >
                  <Volume2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              {current.phonetic && <div className="mt-1 font-mono text-sm text-slate-500">{current.phonetic}</div>}

              {flipped ? (
                <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-left">
                  <div className="text-center text-xl font-bold text-brand-700">{current.meaning}</div>
                  {current.contextSentence && (
                    <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
                      <b>Ngữ cảnh:</b> {current.contextSentence}
                    </div>
                  )}
                  {current.audioClipUrl && (
                    <div onClick={(e) => e.stopPropagation()}>
                      <AudioPlayer src={current.audioClipUrl} />
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-brand-600">
                  <RotateCw className="h-4 w-4" aria-hidden="true" /> Lật thẻ xem nghĩa
                </div>
              )}
            </div>

            {flipped && (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {RATING_DEFS.map((r) => (
                    <button
                      key={r.q}
                      disabled={reviewMut.isPending}
                      onClick={() => reviewMut.mutate({ id: current.id, quality: r.q })}
                      className={cn("cursor-pointer rounded-xl border p-3 text-center transition", r.cls)}
                    >
                      <div className="text-sm font-bold">{r.label}</div>
                      <div className="mt-0.5 font-mono text-xs opacity-80">Hẹn: {previewSm2Interval(r.q, current)}</div>
                    </button>
                  ))}
                </div>
                <p className="text-center text-[11px] text-slate-400">
                  Mẹo: Dùng phím tắt <kbd className="font-mono">1</kbd> <kbd className="font-mono">2</kbd> <kbd className="font-mono">3</kbd> <kbd className="font-mono">4</kbd> để đánh giá nhanh và cộng điểm chuỗi học.
                </p>
              </div>
            )}
          </div>
        )
      )}

      {tab === "deck" && (
        allQ.isLoading ? <Spinner /> : allQ.isError ? <ErrorBox error={allQ.error} /> : !allQ.data?.length ? (
          <Empty><Layers className="mx-auto mb-2 h-8 w-8 text-slate-400" aria-hidden="true" />Chưa có flashcard nào.</Empty>
        ) : (
          <div className="card overflow-x-auto p-0">
            <table className="w-full text-left text-sm">
              <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Từ vựng</th>
                  <th className="px-4 py-3">Nghĩa</th>
                  <th className="px-4 py-3">Chu kỳ SM-2</th>
                  <th className="px-4 py-3">Hạn ôn</th>
                  <th className="px-4 py-3 text-right">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {allQ.data.map((c) => {
                  const isDue = new Date(c.dueAt).getTime() <= Date.now();
                  return (
                    <tr key={String(c.id)} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{c.word}</div>
                        {c.phonetic && <div className="font-mono text-xs text-slate-500">{c.phonetic}</div>}
                      </td>
                      <td className="px-4 py-3">
                        <div>{c.meaning}</div>
                        {c.contextSentence && <div className="mt-0.5 max-w-md truncate text-xs text-slate-400">{c.contextSentence}</div>}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {c.intervalDays === 0 ? "Học lại (10p)" : `${c.intervalDays} ngày`} · EF {c.easeFactor.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {isDue ? (
                          <span className="badge bg-accent-100 text-accent-700">Đến hạn ngay</span>
                        ) : (
                          <span className="font-mono text-slate-600">{new Date(c.dueAt).toLocaleDateString("vi-VN")}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => delMut.mutate(c.id)} className="cursor-pointer rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" aria-label="Xóa">
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Thêm Flashcard từ vựng">
        <div className="space-y-3">
          <div>
            <label className="label">Từ tiếng Anh</label>
            <div className="flex gap-2">
              <input value={word} onChange={(e) => setWord(e.target.value)} className="input" placeholder="vd: reimburse" />
              <button type="button" disabled={!word.trim() || lookupMut.isPending} onClick={() => lookupMut.mutate(word.trim())} className="btn-secondary shrink-0">
                <Sparkles className="h-4 w-4" aria-hidden="true" /> Tra nhanh
              </button>
            </div>
          </div>
          <div>
            <label className="label">Phiên âm</label>
            <input value={phonetic} onChange={(e) => setPhonetic(e.target.value)} className="input font-mono" placeholder="/ˌriːɪmˈbɜːrs/" />
          </div>
          <div>
            <label className="label">Nghĩa tiếng Việt</label>
            <input value={meaning} onChange={(e) => setMeaning(e.target.value)} className="input" placeholder="hoàn tiền, bồi hoàn" />
          </div>
          <div>
            <label className="label">Câu ví dụ ngữ cảnh</label>
            <textarea rows={2} value={contextSentence} onChange={(e) => setContextSentence(e.target.value)} className="input" />
          </div>
          {createMut.isError && <ErrorBox error={createMut.error} />}
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={() => setOpenAdd(false)} className="btn-secondary">Hủy</button>
            <button disabled={!word.trim() || !meaning.trim() || createMut.isPending} onClick={() => createMut.mutate()} className="btn-primary">
              Lưu thẻ
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
