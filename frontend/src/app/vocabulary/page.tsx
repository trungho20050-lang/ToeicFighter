"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen, Volume2, CheckCircle2, Circle, Sparkles, Search, Layers,
  MessageSquareText, Trophy, RotateCw, Check, XCircle, Filter, GraduationCap,
} from "lucide-react";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";
import { useChatStore } from "@/stores/chatStore";
import {
  TOEIC_600_META, TOEIC_600_WORDS, TOEIC_TOPICS, getTopicById,
  type ToeicVocabItem, type VocabFocusTag,
} from "@/data/toeic600";
import { PageHeader, Empty } from "@/components/ui";
import { cn, errMsg } from "@/lib/utils";

const LEARNED_KEY = "toeicpulse-vocab600-learned";
const PAGE_SIZE = 24;

type FocusFilter = "all" | VocabFocusTag | "highFreq" | "unlearned" | "learned";
type StudyMode = "list" | "quiz";

const POS_LABELS: Record<string, string> = {
  n: "Danh từ",
  v: "Động từ",
  adj: "Tính từ",
  adv: "Trạng từ",
  prep: "Giới từ",
  conj: "Liên từ",
  phr: "Cụm từ",
};

interface QuizQuestion {
  item: ToeicVocabItem;
  choices: string[];
  correctIndex: number;
}

function buildQuiz(pool: ToeicVocabItem[], count = 10): QuizQuestion[] {
  if (pool.length < 4) return [];
  const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, Math.min(count, pool.length));
  return shuffled.map((item) => {
    const distractors = TOEIC_600_WORDS
      .filter((w) => w.id !== item.id && w.meaningVi !== item.meaningVi)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((w) => w.meaningVi);
    const raw = [item.meaningVi, ...distractors];
    const order = raw.map((val, idx) => ({ val, isCorrect: idx === 0, r: Math.random() })).sort((a, b) => a.r - b.r);
    return {
      item,
      choices: order.map((o) => o.val),
      correctIndex: order.findIndex((o) => o.isCorrect),
    };
  });
}

export default function VocabularyPage() {
  const token = useAuthStore((s) => s.accessToken);
  const qc = useQueryClient();
  const openWithPrompt = useChatStore((s) => s.openWithPrompt);

  const [topicId, setTopicId] = useState<string>("all");
  const [focus, setFocus] = useState<FocusFilter>("all");
  const [search, setSearch] = useState("");
  const [accent, setAccent] = useState<"en-US" | "en-GB">("en-US");
  const [mode, setMode] = useState<StudyMode>("list");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [learnedIds, setLearnedIds] = useState<number[]>([]);
  const [savedIds, setSavedIds] = useState<Record<number, boolean>>({});
  const [saveNotice, setSaveNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Quiz state
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LEARNED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setLearnedIds(parsed.filter((x) => typeof x === "number"));
      }
    } catch { /* ignore */ }
  }, []);

  const learnedSet = useMemo(() => new Set(learnedIds), [learnedIds]);

  const toggleLearned = (id: number) => {
    setLearnedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try { localStorage.setItem(LEARNED_KEY, JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  };

  const speakWord = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = accent;
    u.rate = 0.95;
    window.speechSynthesis.speak(u);
  };

  const saveSrsMut = useMutation({
    mutationFn: (w: ToeicVocabItem) =>
      api.post("/flashcards", {
        word: w.word,
        phonetic: w.phonetic,
        meaning: w.meaningVi,
        contextSentence: `${w.exampleEn} — (${w.exampleVi})`,
      }),
    onSuccess: (_res, w) => {
      setSavedIds((m) => ({ ...m, [w.id]: true }));
      setSaveNotice({ type: "ok", text: `Đã lưu "${w.word}" vào bộ thẻ Flashcard SM-2.` });
      void qc.invalidateQueries({ queryKey: ["fc-stats"] });
      void qc.invalidateQueries({ queryKey: ["fc-due"] });
      void qc.invalidateQueries({ queryKey: ["fc-all"] });
    },
    onError: (err) => {
      setSaveNotice({ type: "err", text: errMsg(err) });
    },
  });

  const handleSaveSrs = (w: ToeicVocabItem) => {
    setSaveNotice(null);
    if (!token) {
      setSaveNotice({ type: "err", text: "Hãy đăng nhập tài khoản để lưu từ vào kho Flashcard SM-2 cá nhân." });
      return;
    }
    saveSrsMut.mutate(w);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TOEIC_600_WORDS.filter((w) => {
      if (topicId !== "all" && w.topicId !== topicId) return false;
      if (focus === "grammar" && !w.tags.includes("grammar")) return false;
      if (focus === "listening" && !w.tags.includes("listening")) return false;
      if (focus === "reading" && !w.tags.includes("reading")) return false;
      if (focus === "highFreq" && !w.highFreq) return false;
      if (focus === "learned" && !learnedSet.has(w.id)) return false;
      if (focus === "unlearned" && learnedSet.has(w.id)) return false;
      if (q) {
        return (
          w.word.toLowerCase().includes(q) ||
          w.meaningVi.toLowerCase().includes(q) ||
          w.examTip.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [topicId, focus, search, learnedSet]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [topicId, focus, search]);

  const startQuiz = () => {
    const pool = filtered.length >= 4 ? filtered : TOEIC_600_WORDS;
    setQuiz(buildQuiz(pool, 10));
    setQuizIdx(0);
    setPicked(null);
    setScore(0);
    setQuizDone(false);
    setMode("quiz");
  };

  const activeTopic = topicId !== "all" ? getTopicById(topicId) : null;
  const shownWords = filtered.slice(0, visibleCount);
  const progressPct = Math.round((learnedIds.length / TOEIC_600_META.totalWords) * 100);
  const curQ = quiz[quizIdx];

  return (
    <div className="space-y-6">
      <PageHeader
        title="600 Từ vựng TOEIC Cơ bản"
        subtitle="15 chủ đề cốt lõi thường gặp nhất trong Ngữ pháp (Part 5–6), Bài nghe (Part 1–4) và Đọc hiểu (Part 7)."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1" role="group" aria-label="Chọn giọng phát âm">
              {(["en-US", "en-GB"] as const).map((ac) => (
                <button
                  key={ac}
                  type="button"
                  onClick={() => setAccent(ac)}
                  className={cn(
                    "cursor-pointer rounded-lg px-2.5 py-1 text-xs font-bold transition",
                    accent === ac ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100",
                  )}
                >
                  {ac === "en-US" ? "US" : "UK"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => (mode === "list" ? startQuiz() : setMode("list"))}
              className={mode === "list" ? "btn-accent" : "btn-secondary"}
            >
              {mode === "list" ? (
                <>
                  <GraduationCap className="h-4 w-4" aria-hidden="true" /> Trắc nghiệm nhanh
                </>
              ) : (
                <>
                  <BookOpen className="h-4 w-4" aria-hidden="true" /> Quay lại danh sách
                </>
              )}
            </button>
          </div>
        }
      />

      {/* Summary Bento */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
            <span>Tiến độ ghi nhớ</span>
            <span className="font-mono text-brand-700">{progressPct}%</span>
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-slate-900">
            {learnedIds.length} <span className="text-sm font-semibold text-slate-400">/ {TOEIC_600_META.totalWords} từ</span>
          </div>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600 transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        <div className="card">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Trọng tâm Ngữ pháp (Part 5–6)</div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-brand-700">{TOEIC_600_META.grammarCount} từ</div>
          <p className="mt-1 text-xs text-slate-600">Kèm bẫy từ loại, giới từ, liên từ và collocation hay thi.</p>
        </div>

        <div className="card">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Trọng tâm Bài nghe (Part 1–4)</div>
          <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-accent-600">{TOEIC_600_META.listeningCount} từ</div>
          <p className="mt-1 text-xs text-slate-600">Tập trung paraphrase đáp án đúng và từ đồng âm gây nhiễu.</p>
        </div>
      </div>

      {saveNotice && (
        <div
          role={saveNotice.type === "err" ? "alert" : "status"}
          className={cn(
            "flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm",
            saveNotice.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-amber-200 bg-amber-50 text-amber-900",
          )}
        >
          <span>{saveNotice.text}</span>
          {!token && saveNotice.type === "err" && (
            <Link href="/login" className="btn-primary py-1.5 text-xs">Đăng nhập ngay</Link>
          )}
        </div>
      )}

      {/* Search & Focus Filter Bar */}
      <div className="card space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm từ tiếng Anh, nghĩa tiếng Việt hoặc mẹo thi (vd: comply, hóa đơn, Part 5)..."
              aria-label="Tìm kiếm từ vựng TOEIC"
              className="input pl-10"
            />
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Filter className="h-4 w-4 text-brand-600" aria-hidden="true" />
            Hiển thị <span className="font-mono text-slate-900">{filtered.length}</span> từ phù hợp
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {([
            ["all", `Tất cả (${TOEIC_600_META.totalWords})`],
            ["grammar", "Ngữ pháp (Part 5–6)"],
            ["listening", "Bài nghe (Part 1–4)"],
            ["reading", "Đọc hiểu (Part 7)"],
            ["highFreq", "Tần suất cao nhất"],
            ["unlearned", "Chưa thuộc"],
            ["learned", "Đã thuộc"],
          ] as [FocusFilter, string][]).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFocus(k)}
              className={cn(
                "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                focus === k
                  ? "border-brand-600 bg-brand-600 text-white shadow-xs"
                  : "border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Topic Selector */}
        <div>
          <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">15 Chủ đề TOEIC chuẩn</div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTopicId("all")}
              className={cn(
                "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
                topicId === "all"
                  ? "border-brand-600 bg-brand-50 text-brand-800"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-white",
              )}
            >
              Tất cả chủ đề
            </button>
            {TOEIC_TOPICS.map((t, idx) => {
              const tWords = TOEIC_600_WORDS.filter((w) => w.topicId === t.id);
              const tDone = tWords.filter((w) => learnedSet.has(w.id)).length;
              const active = topicId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTopicId(t.id)}
                  className={cn(
                    "cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition",
                    active
                      ? "border-brand-600 bg-brand-50 text-brand-800 ring-1 ring-brand-300"
                      : "border-slate-200 bg-white text-slate-700 hover:border-brand-300",
                  )}
                >
                  <span>{idx + 1}. {t.nameVi}</span>
                  <span className="ml-1.5 font-mono text-[11px] text-slate-400">{tDone}/40</span>
                </button>
              );
            })}
          </div>
          {activeTopic && (
            <div className="mt-3 rounded-xl border border-brand-200/70 bg-brand-50/50 px-3.5 py-2.5 text-xs text-brand-900">
              <span className="font-bold">{activeTopic.nameVi}</span> ({activeTopic.nameEn}) — {activeTopic.description}{" "}
              <span className="font-semibold text-brand-700">· Trọng tâm: {activeTopic.focus}</span>
            </div>
          )}
        </div>
      </div>

      {/* Mode 1: Vocabulary List */}
      {mode === "list" && (
        filtered.length === 0 ? (
          <Empty>
            <BookOpen className="mx-auto mb-2 h-8 w-8 text-slate-400" aria-hidden="true" />
            Không tìm thấy từ vựng khớp bộ lọc. Hãy thử xóa từ khóa hoặc chuyển sang “Tất cả”.
          </Empty>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {shownWords.map((w) => {
                const isLearned = learnedSet.has(w.id);
                const topic = getTopicById(w.topicId);
                return (
                  <article
                    key={w.id}
                    className={cn(
                      "card flex flex-col justify-between gap-3 transition",
                      isLearned && "border-emerald-200 bg-emerald-50/20",
                    )}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-extrabold text-slate-900">{w.word}</h3>
                            <span className="font-mono text-xs text-slate-500">{w.phonetic}</span>
                            <span className="badge bg-slate-100 text-slate-700">{POS_LABELS[w.pos] || w.pos}</span>
                            {w.highFreq && <span className="badge bg-accent-50 text-accent-700">Thi nhiều</span>}
                          </div>
                          <div className="mt-1 text-base font-bold text-brand-700">{w.meaningVi}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => speakWord(w.word)}
                          aria-label={`Nghe phát âm từ ${w.word}`}
                          className="cursor-pointer rounded-xl bg-brand-50 p-2 text-brand-700 transition hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {topic && <span className="badge bg-slate-100 text-slate-600">{topic.nameVi}</span>}
                        {w.tags.includes("grammar") && <span className="badge bg-brand-50 text-brand-700">Ngữ pháp</span>}
                        {w.tags.includes("listening") && <span className="badge bg-teal-50 text-teal-700">Bài nghe</span>}
                        {w.tags.includes("reading") && <span className="badge bg-sky-50 text-sky-700">Đọc hiểu</span>}
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                        <div className="font-semibold text-slate-900">{w.exampleEn}</div>
                        <div className="mt-0.5 text-slate-500">{w.exampleVi}</div>
                      </div>

                      <div className="flex items-start gap-1.5 rounded-xl border border-amber-200/70 bg-amber-50/50 px-3 py-2 text-xs text-amber-900">
                        <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-600" aria-hidden="true" />
                        <span>{w.examTip}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <button
                        type="button"
                        onClick={() => toggleLearned(w.id)}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition",
                          isLearned
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                        )}
                      >
                        {isLearned ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Circle className="h-3.5 w-3.5" aria-hidden="true" />}
                        {isLearned ? "Đã thuộc" : "Đánh dấu thuộc"}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSaveSrs(w)}
                          disabled={savedIds[w.id] || saveSrsMut.isPending}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-brand-300 hover:text-brand-700 disabled:opacity-60"
                        >
                          {savedIds[w.id] ? <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" /> : <Layers className="h-3.5 w-3.5" aria-hidden="true" />}
                          {savedIds[w.id] ? "Đã lưu SRS" : "Lưu SRS"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openWithPrompt(
                              `Giải thích cách dùng từ "${w.word}" (${w.pos}) trong bài thi TOEIC và phân biệt các bẫy hay gặp.`,
                              { word: w.word },
                              true,
                            )
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
                        >
                          <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" /> Hỏi AI
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {visibleCount < filtered.length && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="btn-secondary"
                >
                  Xem thêm ({filtered.length - visibleCount} từ còn lại)
                </button>
              </div>
            )}
          </>
        )
      )}

      {/* Mode 2: Interactive 10-question Quiz */}
      {mode === "quiz" && (
        quizDone ? (
          <div className="card mx-auto max-w-lg space-y-4 py-8 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <Trophy className="h-7 w-7" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              Kết quả: <span className="font-mono text-brand-700">{score}/{quiz.length}</span> câu đúng
            </h2>
            <p className="text-sm text-slate-600">
              {score >= 8
                ? "Rất chắc từ vựng! Bạn có thể chuyển sang chủ đề tiếp theo hoặc làm bài Test nhanh."
                : "Hãy ôn kỹ lại phần ghi chú bẫy Part 1–7 ở danh sách và thử làm lại lượt mới."}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button type="button" onClick={startQuiz} className="btn-primary">
                <RotateCw className="h-4 w-4" aria-hidden="true" /> Đề mới 10 câu
              </button>
              <button type="button" onClick={() => setMode("list")} className="btn-secondary">
                Xem danh sách từ
              </button>
            </div>
          </div>
        ) : curQ ? (
          <div className="card mx-auto max-w-xl space-y-5 p-6">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
              <span>Câu <span className="font-mono text-slate-900">{quizIdx + 1}/{quiz.length}</span></span>
              <span className="badge bg-brand-50 text-brand-700">Điểm: {score}</span>
            </div>

            <div className="rounded-2xl bg-slate-50 p-5 text-center">
              <div className="flex items-center justify-center gap-2">
                <span className="text-2xl font-extrabold text-slate-900">{curQ.item.word}</span>
                <button
                  type="button"
                  onClick={() => speakWord(curQ.item.word)}
                  aria-label="Phát âm từ câu hỏi"
                  className="cursor-pointer rounded-full bg-white p-2 text-brand-700 shadow-xs hover:bg-brand-50"
                >
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-1 font-mono text-xs text-slate-500">
                {curQ.item.phonetic} · {POS_LABELS[curQ.item.pos] || curQ.item.pos}
              </div>
              <p className="mt-3 text-xs italic text-slate-600">{curQ.item.exampleEn}</p>
            </div>

            <div className="space-y-2.5">
              {curQ.choices.map((c, idx) => {
                const answered = picked !== null;
                const isRight = idx === curQ.correctIndex;
                const isChosen = picked === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() => {
                      setPicked(idx);
                      if (idx === curQ.correctIndex) setScore((s) => s + 1);
                    }}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm font-medium transition",
                      answered && isRight
                        ? "border-emerald-400 bg-emerald-50 text-emerald-900"
                        : answered && isChosen
                          ? "border-rose-400 bg-rose-50 text-rose-900"
                          : "border-slate-200 bg-white hover:border-brand-300 hover:bg-brand-50/40",
                    )}
                  >
                    <span>{c}</span>
                    {answered && isRight && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />}
                    {answered && isChosen && !isRight && <XCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {picked !== null && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="rounded-xl bg-amber-50/70 p-3 text-xs text-amber-900">
                  <b>Mẹo phòng thi:</b> {curQ.item.examTip}
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (quizIdx + 1 >= quiz.length) {
                        setQuizDone(true);
                      } else {
                        setQuizIdx((i) => i + 1);
                        setPicked(null);
                      }
                    }}
                    className="btn-primary"
                  >
                    {quizIdx + 1 >= quiz.length ? "Xem kết quả" : "Câu tiếp theo"}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <Empty>Chủ đề/bộ lọc hiện tại cần tối thiểu 4 từ để tạo trắc nghiệm.</Empty>
        )
      )}
    </div>
  );
}
