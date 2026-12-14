"use client";
import { create } from "zustand";

export interface ChatQuestionContext {
  questionId?: string | number;
  partNumber?: number;
  questionContent?: string;
  options?: string[];
  correctOption?: string;
  chosenOption?: string | null;
  passageSnippet?: string | null;
  word?: string;
}

interface ChatStoreState {
  open: boolean;
  draft: string;
  context: ChatQuestionContext | null;
  pendingAutoSend: boolean;
  setOpen: (open: boolean) => void;
  setDraft: (draft: string) => void;
  openWithPrompt: (prompt: string, context?: ChatQuestionContext, autoSend?: boolean) => void;
  clearContext: () => void;
  consumePendingSend: () => void;
}

export const useChatStore = create<ChatStoreState>((set) => ({
  open: false,
  draft: "",
  context: null,
  pendingAutoSend: false,
  setOpen: (open) => set({ open }),
  setDraft: (draft) => set({ draft }),
  openWithPrompt: (prompt, context, autoSend = true) =>
    set({
      open: true,
      draft: prompt,
      context: context ?? null,
      pendingAutoSend: autoSend,
    }),
  clearContext: () => set({ context: null }),
  consumePendingSend: () => set({ pendingAutoSend: false }),
}));
