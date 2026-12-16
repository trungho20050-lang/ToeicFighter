"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Sparkles, Loader2, Lightbulb, Search, Database, ShieldAlert, Crown } from "lucide-react";
import { ApiError, api } from "@/lib/api";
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
      <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3.5">
        <button onClick={() => m.mutate()} disabled={m.isPending} className="btn-primary">
          {m.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
          AI giải thích bẫy
        </button>
        {m.isError && (
          m.error instanceof ApiError &&
          m.error.status === 403 &&
          typeof m.error.data === "object" &&
          m.error.data !== null &&
          (m.error.data as { code?: string }).code === "PRO_REQUIRED" ? (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
              <span className="font-semibold">{m.error.message}</span>
              <Link
                href="/pricing"
                className="inline-flex items-center gap-1 rounded-lg bg-accent-500 px-2.5 py-1 font-bold text-white transition hover:bg-accent-600"
              >
                <Crown className="h-3.5 w-3.5" aria-hidden="true" /> Nâng cấp PRO
              </Link>
            </div>
          ) : (
            <div className="mt-2"><ErrorBox error={m.error} /></div>
          )
        )}
      </div>
    );
  }

  const tier = res ? res.cacheTier.replace("_", " ") : null;
  return (
    <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-brand-50/80 via-white to-accent-50/40 p-4 sm:p-5">
      <div className="mb-3.5 flex flex-wrap items-center gap-2">
        <span className="badge bg-rose-100 text-rose-800">
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> {ex.trapNameVi}
        </span>
        <span className="badge border border-slate-200 bg-white text-slate-600">
          <Sparkles className="h-3 w-3 text-brand-600" aria-hidden="true" /> {ex.modelUsed}
        </span>
        {res && (
          <span className={`badge font-mono ${res.cacheHit ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
            <Database className="h-3 w-3" aria-hidden="true" />
            {res.cacheHit ? `Cache Hit · ${res.latencyMs}ms` : `AI Live · ${res.latencyMs}ms`} ({tier})
          </span>
        )}
      </div>

      <div className="space-y-3 text-sm leading-relaxed">
        <div>
          <div className="font-bold text-slate-900">Vì sao phương án bạn chọn là bẫy?</div>
          <p className="mt-0.5 text-slate-700">{ex.whyWrongVi}</p>
        </div>

        {ex.keywordEvidence?.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 font-bold text-slate-900">
              <Search className="h-4 w-4 text-brand-600" aria-hidden="true" /> Từ khóa bằng chứng
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ex.keywordEvidence.map((k, i) => (
                <span key={i} className="rounded-lg border border-amber-200 bg-amber-100/80 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                  {k}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="font-bold text-slate-900">Lập luận đáp án đúng</div>
          <p className="mt-0.5 text-slate-700">{ex.correctReasoningVi}</p>
        </div>

        <div className="flex gap-2.5 rounded-xl border border-brand-100 bg-white/90 p-3 text-brand-900">
          <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" aria-hidden="true" />
          <div><b>Mẹo né bẫy:</b> {ex.proTipVi}</div>
        </div>
      </div>
    </div>
  );
}
