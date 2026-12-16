"use client";
import { AlertTriangle } from "lucide-react";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Cell,
} from "recharts";
import { cn } from "@/lib/utils";
import type { Pace, RadarPoint } from "@/types/toeic";

interface RadarRow {
  part: number;
  name: string;
  label: string;
  score: number;
  correct?: number;
  total?: number;
}

function RadarTooltipContent({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: RadarRow }[];
}) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  const hasCount = typeof row.total === "number";
  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur-sm">
      <div className="font-bold text-slate-900">
        Part {row.part} — {row.label}
      </div>
      <div className="mt-1 flex items-center justify-between gap-4 font-mono tabular-nums">
        <span className="text-slate-500">Độ chính xác</span>
        <span className="font-bold text-brand-700">
          {hasCount && row.total === 0 ? "—" : `${row.score}%`}
        </span>
      </div>
      {hasCount && (
        <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
          {row.total === 0 ? "Chưa có dữ liệu làm bài" : `Đúng ${row.correct ?? 0}/${row.total} câu`}
        </div>
      )}
    </div>
  );
}

export function Radar7PartsChart({
  data,
  height = 260,
  compact = false,
}: {
  data: RadarPoint[];
  height?: number;
  compact?: boolean;
}) {
  const rows: RadarRow[] = [1, 2, 3, 4, 5, 6, 7].map((p) => {
    const d = data.find((x) => x.part === p);
    return {
      part: p,
      name: `P${p}`,
      label: d?.label ?? `Part ${p}`,
      score: Math.round(d?.score ?? 0),
      correct: d?.correct,
      total: d?.total,
    };
  });

  return (
    <div className="space-y-3">
      <div style={{ height }} className="w-full">
        <ResponsiveContainer>
          <RadarChart data={rows} outerRadius="70%" margin={{ top: 12, right: 20, bottom: 8, left: 20 }}>
            <PolarGrid gridType="polygon" stroke="#e2e8f0" />
            <PolarAngleAxis
              dataKey="name"
              tick={{ fill: "#334155", fontSize: 12, fontWeight: 700 }}
              tickLine={false}
            />
            <PolarRadiusAxis
              domain={[0, 100]}
              tickCount={5}
              angle={64}
              axisLine={false}
              tick={{ fill: "#94a3b8", fontSize: 10 }}
              tickFormatter={(v) => (v === 0 ? "" : `${v}%`)}
            />
            <Tooltip content={<RadarTooltipContent />} />
            <Radar
              dataKey="score"
              stroke="#0d9488"
              strokeWidth={2.5}
              fill="#14b8a6"
              fillOpacity={0.24}
              dot={{ r: 3.5, fill: "#0d9488", stroke: "#ffffff", strokeWidth: 1.5 }}
              activeDot={{ r: 5.5, fill: "#0f766e", stroke: "#ffffff", strokeWidth: 2 }}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {!compact && (
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
          {rows.map((r) => {
            const hasCount = typeof r.total === "number";
            const empty = hasCount && r.total === 0;
            const toneBar = empty
              ? "bg-slate-200"
              : r.score >= 75
                ? "bg-emerald-500"
                : r.score >= 50
                  ? "bg-amber-500"
                  : "bg-rose-500";
            const toneText = empty
              ? "text-slate-400"
              : r.score >= 75
                ? "text-emerald-700"
                : r.score >= 50
                  ? "text-amber-700"
                  : "text-rose-700";

            return (
              <div
                key={r.part}
                title={
                  empty
                    ? `Part ${r.part} (${r.label}): Chưa có dữ liệu`
                    : hasCount
                      ? `Part ${r.part} (${r.label}): ${r.score}% (${r.correct ?? 0}/${r.total} câu)`
                      : `Part ${r.part} (${r.label}): ${r.score}%`
                }
                className="rounded-lg border border-slate-200/80 bg-slate-50/75 px-2 py-1.5 text-center"
              >
                <div className="text-[11px] font-bold text-slate-600">{r.name}</div>
                <div className={cn("font-mono text-xs font-extrabold tabular-nums", toneText)}>
                  {empty ? "—" : `${r.score}%`}
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className={cn("h-full rounded-full transition-[width] duration-300", toneBar)}
                    style={{ width: empty ? "0%" : `${Math.max(4, Math.min(100, r.score))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PaceTrackerChart({ parts, height = 280 }: { parts: Pace["parts"]; height?: number }) {
  const rows = parts.map((p) => ({
    name: `P${p.part}`,
    avg: Math.round(p.avgSec),
    bench: p.benchmarkSec,
    warn: p.status === "SLOW" || (p.part === 5 && p.avgSec > 30) || (p.part === 7 && p.avgSec > 65),
  }));
  return (
    <div>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer>
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fill: "#334155", fontSize: 12, fontWeight: 600 }} />
            <YAxis unit="s" tick={{ fill: "#64748b", fontSize: 12 }} />
            <Tooltip
              contentStyle={{ borderRadius: 12, borderColor: "#cbd5e1", fontSize: 13 }}
              formatter={(v, n) => [`${v}s`, n === "avg" ? "Trung bình của bạn" : "Mức chuẩn TOEIC"]}
            />
            <Bar dataKey="bench" name="bench" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
            <Bar dataKey="avg" name="avg" radius={[6, 6, 0, 0]}>
              {rows.map((r, i) => <Cell key={i} fill={r.warn ? "#e11d48" : "#0d9488"} />)}
            </Bar>
            <ReferenceLine y={30} stroke="#ea580c" strokeDasharray="4 4" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs font-medium text-slate-600">
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-3 rounded bg-slate-300" />Mức chuẩn</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-3 rounded bg-brand-600" />Đạt tốc độ</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-3 rounded bg-rose-600" />Cần tăng tốc (Part 5 &gt; 30s, Part 7 &gt; 65s)</span>
      </div>
      <ul className="mt-3 space-y-2 text-sm">
        {parts.filter((p) => p.warning).map((p) => (
          <li key={p.part} className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span><b>Part {p.part}:</b> {p.warning}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
