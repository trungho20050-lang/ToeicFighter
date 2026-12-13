"use client";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Sparkles, Loader2, Lightbulb, Search, Database } from "lucide-react";
import { api } from "@/lib/api";
import type { AiExplanation, ExplainResult, Id } from "@/types/toeic";
import { ErrorBox } from "@/components/ui";

export function AiTrapExplanationCard({ questionId, chosenOption, initial, autoLoad }: {
  questionId: Id; chosenOption: string; initial?: AiExplanation | null; autoLoad?: boolean;
}) {
  const [res, setRes] = useState<ExplainResult | null>(null);
  const m = useMutation({
    mutationFn: () => api.post<ExplainResult>("/ai/explain-mistake", { questionId, chosenOption }),
    onSuccess: setRes,
  });
  const ex = res?.explanation ?? initial ?? null;
  const { mutate } = m;
  useEffect(() => { if (autoLoad && !initial) mutate(); }, [autoLoad, initial, mutate]);

  if (!ex) {
    return (
      <div className="rounded-xl border border-brand-200 bg-brand-50 p-3">
        <button onClick={() => m.mutate()} disabled={m.isPending} className="btn-primary">
          {m.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} AI giải thích bẫy
        </button>
        {m.isError && <div className="mt-2"><ErrorBox error={m.error} /></div>}
      </div>
    );
  }
  const tier = res ? res.cacheTier.replace("_", " ") : null;
  return (
    <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50 to-teal-50 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="badge bg-rose-100 text-rose-700">🪤 {ex.trapNameVi}</span>
        <span className="badge bg-white text-slate-500"><Sparkles className="h-3 w-3" /> {ex.modelUsed}</span>
        {res && (
          <span className={`badge ${res.cacheHit ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
            <Database className="h-3 w-3" />
            {res.cacheHit ? `Cache Hit • ${res.latencyMs}ms` : `Cache Miss • ${res.latencyMs}ms`} · {tier}
          </span>
        )}
      </div>
      <div className="space-y-3 text-sm">
        <div><div className="font-semibold text-slate-900">Vì sao sai?</div><p className="text-slate-700">{ex.whyWrongVi}</p></div>
        {ex.keywordEvidence?.length > 0 && (
          <div>
            <div className="mb-1 flex items-center gap-1 font-semibold text-slate-900"><Search className="h-4 w-4" /> Từ khóa bằng chứng</div>
            <div className="flex flex-wrap gap-1.5">
              {ex.keywordEvidence.map((k, i) => <span key={i} className="rounded-md bg-yellow-200 px-2 py-0.5 font-medium text-slate-800">{k}</span>)}
            </div>
          </div>
        )}
        <div><div className="font-semibold text-slate-900">Lập luận đáp án đúng</div><p className="text-slate-700">{ex.correctReasoningVi}</p></div>
        <div className="flex gap-2 rounded-xl bg-white/80 p-3 text-teal-800">
          <Lightbulb className="h-5 w-5 shrink-0 text-amber-500" /> <div><b>Mẹo:</b> {ex.proTipVi}</div>
        </div>
      </div>
    </div>
  );
}
