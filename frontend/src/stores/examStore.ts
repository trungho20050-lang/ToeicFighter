import { create } from "zustand";
import { api } from "@/lib/api";
import type { AnswerState, AttemptPayload, Id } from "@/types/toeic";

const key = (id: Id) => `toeicpulse-exam-${id}`;

interface Persisted {
  answers: Record<string, AnswerState>;
  endsAt: number;
  dirty: boolean;
}

interface ExamState {
  attemptId: string | null;
  answers: Record<string, AnswerState>;
  endsAt: number; // epoch ms
  online: boolean;
  dirty: boolean;
  saving: boolean;
  lastSavedAt: number | null;
  init: (a: AttemptPayload) => void;
  select: (questionId: Id, option: string | null) => void;
  toggleFlag: (questionId: Id) => void;
  addTime: (questionId: Id, sec: number) => void;
  remainingSec: () => number;
  list: () => AnswerState[];
  flush: () => Promise<void>;
  setOnline: (v: boolean) => void;
  clear: () => void;
}

let timer: ReturnType<typeof setTimeout> | null = null;

function persist(s: ExamState) {
  if (!s.attemptId || typeof window === "undefined") return;
  const p: Persisted = { answers: s.answers, endsAt: s.endsAt, dirty: s.dirty };
  try { localStorage.setItem(key(s.attemptId), JSON.stringify(p)); } catch { /* quota */ }
}

export const useExamStore = create<ExamState>((set, get) => {
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { void get().flush(); }, 5000);
  };
  const touch = (patch: Partial<ExamState>) => {
    set({ ...patch, dirty: true });
    persist(get());
    schedule();
  };
  return {
    attemptId: null, answers: {}, endsAt: 0, online: true, dirty: false, saving: false, lastSavedAt: null,

    init: (a) => {
      const serverEnds = Date.now() + a.remainingSec * 1000;
      const answers: Record<string, AnswerState> = {};
      for (const q of a.parts.flatMap((p) => p.groups.flatMap((g) => g.questions))) {
        answers[String(q.id)] = { questionId: q.id, selectedOption: null, timeSpentSec: 0, isFlagged: false };
      }
      for (const x of a.answers ?? []) answers[String(x.questionId)] = { ...x };
      let endsAt = serverEnds;
      let dirty = false;
      try {
        const raw = localStorage.getItem(key(a.id));
        if (raw) {
          const p = JSON.parse(raw) as Persisted;
          for (const [qid, v] of Object.entries(p.answers ?? {})) {
            const s = answers[qid];
            if (!s) continue;
            answers[qid] = {
              questionId: s.questionId,
              selectedOption: v.selectedOption ?? s.selectedOption,
              isFlagged: v.isFlagged,
              timeSpentSec: Math.max(v.timeSpentSec, s.timeSpentSec),
            };
          }
          if (p.endsAt) endsAt = Math.min(p.endsAt, serverEnds);
          dirty = p.dirty;
        }
      } catch { /* ignore */ }
      set({ attemptId: String(a.id), answers, endsAt, dirty, online: typeof navigator === "undefined" ? true : navigator.onLine });
      persist(get());
      if (dirty) schedule();
    },

    select: (qid, option) => {
      const k = String(qid);
      const a = get().answers[k]; if (!a) return;
      touch({ answers: { ...get().answers, [k]: { ...a, selectedOption: option } } });
    },
    toggleFlag: (qid) => {
      const k = String(qid);
      const a = get().answers[k]; if (!a) return;
      touch({ answers: { ...get().answers, [k]: { ...a, isFlagged: !a.isFlagged } } });
    },
    addTime: (qid, sec) => {
      const k = String(qid);
      const a = get().answers[k]; if (!a || sec <= 0) return;
      set({ answers: { ...get().answers, [k]: { ...a, timeSpentSec: a.timeSpentSec + sec } }, dirty: true });
      persist(get());
    },
    remainingSec: () => Math.max(0, Math.round((get().endsAt - Date.now()) / 1000)),
    list: () => Object.values(get().answers),

    flush: async () => {
      const s = get();
      if (!s.attemptId || !s.dirty || s.saving) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) { set({ online: false }); return; }
      set({ saving: true });
      const id = s.attemptId;
      try {
        await api.patch(`/attempts/${id}/autosave`, { answers: s.list(), remainingSec: s.remainingSec() });
        set({ saving: false, dirty: false, online: true, lastSavedAt: Date.now() });
        persist(get());
      } catch {
        set({ saving: false, online: typeof navigator === "undefined" ? true : navigator.onLine });
        schedule();
      }
    },

    setOnline: (v) => {
      set({ online: v });
      if (v) void get().flush();
    },

    clear: () => {
      const id = get().attemptId;
      if (timer) clearTimeout(timer);
      if (id) { try { localStorage.removeItem(key(id)); } catch { /* ignore */ } }
      set({ attemptId: null, answers: {}, endsAt: 0, dirty: false, saving: false });
    },
  };
});
