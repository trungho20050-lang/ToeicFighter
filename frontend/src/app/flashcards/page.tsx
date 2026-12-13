"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Layers, Plus, Sparkles, Trash2, Volume2, RotateCw, Check } from "lucide-react";
import { api } from "@/lib/api";
import { AudioPlayer } from "@/components/AudioPlayer";
import { Empty, ErrorBox, Modal, PageHeader, Spinner } from "@/components/ui";
import type { Flashcard, FlashStats, Lookup } from "@/types/toeic";
import { cn } from "@/lib/utils";

const RATINGS = [
  { q: 1, label: "Quên (Again)", hint: "1 ngày", cls: "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100" },
  { q: 3, label: "Khó (Hard)", hint: "Chậm", cls: "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100" },
  { q: 4, label: "Nhớ (Good)", hint: "Chuẩn SM-2", cls: "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100" },
  { q: 5, label: "Rất dễ (Easy)", hint: "Giãn dài", cls: "border-brand-300 bg-brand-50 text-brand-700 hover:bg-brand-100" },
];

export default function FlashcardsPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<"study" | "deck">("study");
  const [flipped, setFlipped] = useState(false);
  const [openAdd, setOpenAdd] = useState(false);
  const [word, setWord] = useState("");
  const [phonetic, setPhonetic] = useState("");
  const [meaning, setMeaning] = useState("");
  const [contextSentence, setContextSentence] = useState("");

  const statsQ = useQuery({ queryKey: ["fc-stats"], queryFn: () => api.get<FlashStats>("/flashcards/stats") });
  const dueQ = useQuery({ queryKey: ["fc-due"], queryFn: () => api.get<Flashcard[]>("/flashcards?due=true") });
  const allQ = useQuery({ queryKey: ["fc-all"], queryFn: () => api.get<Flashcard[]>("/flashcards?due=false") });

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ["fc-stats"] });
    void qc.invalidateQueries({ queryKey: ["fc-due"] });
    void qc.invalidateQueries({ queryKey: ["fc-all"] });
    void qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const reviewMut = useMutation({
    mutationFn: ({ id, quality }: { id: string | number; quality: number }) =>
      api.post<Flashcard>(`/flashcards/${id}/review`, { quality }),
    onSuccess: () => { setFlipped(false); refreshAll(); },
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Flashcard SRS Ngữ cảnh"
        subtitle="Ôn tập từ vựng theo thuật toán lặp lại ngắt quãng SM-2 gắn liền câu ví dụ và audio gốc."
        action={
          <button onClick={() => setOpenAdd(true)} className="btn-primary">
            <Plus className="h-4 w-4" /> Thêm thẻ mới
          </button>
        }
      />

      {statsQ.data && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card">
            <div className="text-sm text-slate-500">Tổng số thẻ</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {statsQ.data.total}{statsQ.data.limit ? ` / ${statsQ.data.limit}` : " (Pro không giới hạn)"}
            </div>
          </div>
          <div className="card">
            <div className="text-sm text-slate-500">Thẻ đến hạn hôm nay</div>
            <div className="mt-1 text-2xl font-extrabold text-brand-700">{statsQ.data.due} thẻ</div>
          </div>
          <div className="card flex items-center justify-between">
            <div className="flex rounded-xl bg-slate-100 p-1 w-full">
              <button onClick={() => setTab("study")}
                className={cn("flex-1 rounded-lg py-2 text-sm font-semibold", tab === "study" ? "bg-white text-brand-700 shadow-sm" : "text-slate-600")}>
                Ôn tập ({dueCards.length})
              </button>
              <button onClick={() => setTab("deck")}
                className={cn("flex-1 rounded-lg py-2 text-sm font-semibold", tab === "deck" ? "bg-white text-brand-700 shadow-sm" : "text-slate-600")}>
                Kho thẻ ({allQ.data?.length ?? 0})
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === "study" && (
        dueQ.isLoading ? <Spinner /> : dueQ.isError ? <ErrorBox error={dueQ.error} /> : !current ? (
          <Empty>
            <Check className="mx-auto mb-2 h-8 w-8 text-emerald-500" />
            Bạn đã ôn hết toàn bộ thẻ đến hạn hôm nay! Hãy làm thêm đề thi và bôi đen từ mới để nạp thẻ.
          </Empty>
        ) : (
          <div className="mx-auto max-w-2xl space-y-4">
            <div
              onClick={() => setFlipped(!flipped)}
              className="card cursor-pointer border-2 border-brand-100 p-8 text-center transition hover:border-brand-300"
            >
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                Còn {dueCards.length} thẻ · Nhấn để {flipped ? "ẩn đáp án" : "lật mặt sau"}
              </div>
              <div className="flex items-center justify-center gap-3">
                <h2 className="text-3xl font-extrabold text-slate-900">{current.word}</h2>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); speakWord(current.word); }}
                  className="rounded-full bg-brand-50 p-2 text-brand-700 hover:bg-brand-100"
                  aria-label="Phát âm"
                >
                  <Volume2 className="h-5 w-5" />
                </button>
              </div>
              {current.phonetic && <div className="mt-1 text-sm text-slate-500">{current.phonetic}</div>}

              {flipped ? (
                <div className="mt-6 space-y-3 border-t border-slate-100 pt-5 text-left">
                  <div className="text-center text-xl font-bold text-teal-700">{current.meaning}</div>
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
                  <RotateCw className="h-4 w-4" /> Lật thẻ xem nghĩa
                </div>
              )}
            </div>

            {flipped && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {RATINGS.map((r) => (
                  <button
                    key={r.q}
                    disabled={reviewMut.isPending}
                    onClick={() => reviewMut.mutate({ id: current.id, quality: r.q })}
                    className={cn("rounded-xl border p-3 text-center transition", r.cls)}
                  >
                    <div className="text-sm font-bold">{r.label}</div>
                    <div className="text-xs opacity-75">{r.hint}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      )}

      {tab === "deck" && (
        allQ.isLoading ? <Spinner /> : allQ.isError ? <ErrorBox error={allQ.error} /> : !allQ.data?.length ? (
          <Empty><Layers className="mx-auto mb-2 h-8 w-8 text-slate-400" />Chưa có flashcard nào.</Empty>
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
                {allQ.data.map((c) => (
                  <tr key={String(c.id)} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{c.word}</div>
                      {c.phonetic && <div className="text-xs text-slate-500">{c.phonetic}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div>{c.meaning}</div>
                      {c.contextSentence && <div className="mt-0.5 max-w-md truncate text-xs text-slate-400">{c.contextSentence}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{c.intervalDays} ngày · EF {c.easeFactor.toFixed(2)}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{new Date(c.dueAt).toLocaleDateString("vi-VN")}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => delMut.mutate(c.id)} className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50" aria-label="Xóa">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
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
                <Sparkles className="h-4 w-4" /> Tra nhanh
              </button>
            </div>
          </div>
          <div>
            <label className="label">Phiên âm</label>
            <input value={phonetic} onChange={(e) => setPhonetic(e.target.value)} className="input" placeholder="/ˌriːɪmˈbɜːrs/" />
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
