"use client";
import type { ReactNode } from "react";
import { RotateCw, Volume2 } from "lucide-react";
import { AudioPlayer } from "@/components/AudioPlayer";
import { cn } from "@/lib/utils";

interface FlipFlashcardProps {
  cardKey: string | number;
  flipped: boolean;
  onToggleFlip: () => void;
  headerMeta: ReactNode;
  word: string;
  phonetic?: string | null;
  meaning: string;
  contextSentence?: string | null;
  audioClipUrl?: string | null;
  onSpeak: (word: string) => void;
}

export function FlipFlashcard({
  cardKey,
  flipped,
  onToggleFlip,
  headerMeta,
  word,
  phonetic,
  meaning,
  contextSentence,
  audioClipUrl,
  onSpeak,
}: FlipFlashcardProps) {
  return (
    <div key={String(cardKey)} className="flip-scene animate-card-enter">
      <div
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={flipped ? `Mặt sau thẻ ${word}, chạm để lật lại mặt trước` : `Mặt trước thẻ ${word}, chạm để lật xem nghĩa`}
        onClick={onToggleFlip}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onToggleFlip();
          }
        }}
        className={cn(
          "flip-card group cursor-pointer select-none rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2",
          flipped && "is-flipped",
        )}
      >
        {/* Front Face */}
        <div
          aria-hidden={flipped}
          className={cn(
            "flip-face flex min-h-[250px] flex-col items-center justify-between rounded-2xl border-2 border-brand-100 bg-white p-6 text-center shadow-card transition-[border-color,box-shadow] duration-200 group-hover:border-brand-300 group-hover:shadow-card-hover sm:p-8",
            flipped ? "pointer-events-none" : "pointer-events-auto",
          )}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {headerMeta}
            </div>
            <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Mặt trước
            </span>
          </div>

          <div className="my-4 flex flex-col items-center">
            <div className="flex items-center justify-center gap-3">
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                {word}
              </h2>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSpeak(word);
                }}
                className="cursor-pointer rounded-full bg-brand-50 p-2.5 text-brand-700 transition hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                aria-label={`Phát âm từ ${word}`}
              >
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {phonetic && (
              <div className="mt-2 font-mono text-sm text-slate-500">{phonetic}</div>
            )}
          </div>

          <div className="inline-flex items-center gap-2 rounded-full bg-brand-50/90 px-4 py-1.5 text-xs font-semibold text-brand-700 transition group-hover:bg-brand-100">
            <RotateCw className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-45" aria-hidden="true" />
            Chạm thẻ để lật xem nghĩa
          </div>
        </div>

        {/* Back Face */}
        <div
          aria-hidden={!flipped}
          className={cn(
            "flip-face flip-face-back flex min-h-[250px] flex-col justify-between rounded-2xl border-2 border-brand-300 bg-gradient-to-b from-brand-50/45 via-white to-white p-6 text-center shadow-card-hover sm:p-8",
            flipped ? "pointer-events-auto" : "pointer-events-none",
          )}
        >
          <div className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-brand-100/80 pb-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate font-display text-base font-extrabold text-slate-900">
                {word}
              </span>
              {phonetic && (
                <span className="hidden font-mono text-xs text-slate-500 sm:inline">
                  {phonetic}
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSpeak(word);
                }}
                className="cursor-pointer rounded-full bg-brand-50 p-1.5 text-brand-700 transition hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                aria-label={`Phát âm từ ${word}`}
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <span className="shrink-0 rounded-full bg-brand-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-800">
              Nghĩa &amp; Ngữ cảnh
            </span>
          </div>

          <div className="my-4 space-y-3">
            <div className="font-display text-2xl font-extrabold leading-snug text-brand-800">
              {meaning}
            </div>
            {contextSentence && (
              <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3.5 text-left text-sm leading-relaxed text-slate-700 shadow-sm">
                <span className="font-bold text-slate-900">Ngữ cảnh: </span>
                {contextSentence}
              </div>
            )}
            {audioClipUrl && (
              <div onClick={(e) => e.stopPropagation()} className="text-left">
                <AudioPlayer src={audioClipUrl} />
              </div>
            )}
          </div>

          <div className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-500">
            <RotateCw className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
            Chạm thẻ để lật lại mặt trước
          </div>
        </div>
      </div>
    </div>
  );
}
