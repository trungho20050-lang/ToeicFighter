"use client";
import { AudioPlayer, type VoiceLine } from "@/components/AudioPlayer";
import { ExamMediaImage } from "@/components/ExamMediaImage";
import { sanitizeHtml } from "@/lib/sanitize";
import { cn, LETTERS } from "@/lib/utils";

export function QuickQuestion({ content, options, passageHtml, imageUrl, imageUrls, audioUrl, transcript, partNumber, selected, onSelect, correct, disabled }: {
  content: string; options: string[]; passageHtml?: string | null; imageUrl?: string | null; imageUrls?: string[] | null; audioUrl?: string | null;
  transcript?: VoiceLine[] | null; partNumber?: number; selected: string | null; onSelect: (l: string) => void;
  correct?: string | null; disabled?: boolean;
}) {
  return (
    <div className="space-y-4">
      {partNumber && <span className="badge bg-brand-100 text-brand-700">Part {partNumber}</span>}
      {(audioUrl || (transcript && transcript.length > 0)) && <AudioPlayer src={audioUrl} transcript={transcript} hotkey />}
      {(imageUrl || (imageUrls && imageUrls.length > 0)) && (
        <ExamMediaImage imageUrl={imageUrl} imageUrls={imageUrls} partNumber={partNumber} compact />
      )}
      {passageHtml && <div className="passage rounded-xl bg-slate-50 p-3 text-sm" dangerouslySetInnerHTML={{ __html: sanitizeHtml(passageHtml) }} />}
      {content && <p className="font-medium text-slate-900">{content}</p>}
      <div className="space-y-2">
        {options.map((o, i) => {
          const L = LETTERS[i];
          const isSel = selected === L;
          const state = correct ? (L === correct ? "ok" : isSel ? "bad" : "") : "";
          return (
            <button key={L} disabled={disabled} onClick={() => onSelect(L)}
              className={cn("flex w-full items-start gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition",
                state === "ok" ? "border-emerald-400 bg-emerald-50" : state === "bad" ? "border-rose-400 bg-rose-50"
                  : isSel ? "border-brand-500 bg-brand-50" : "border-slate-200 hover:border-brand-300 hover:bg-slate-50")}>
              <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                isSel ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-600")}>{L}</span>
              <span className="pt-0.5">{o.replace(/^\(?[A-D][).]\s*/, "")}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
