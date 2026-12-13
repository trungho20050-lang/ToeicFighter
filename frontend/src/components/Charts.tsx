"use client";
import { AlertTriangle } from "lucide-react";
import {
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Cell,
} from "recharts";
import type { Pace, RadarPoint } from "@/types/toeic";

export function Radar7PartsChart({ data, height = 300 }: { data: RadarPoint[]; height?: number }) {
  const rows = [1, 2, 3, 4, 5, 6, 7].map((p) => {
    const d = data.find((x) => x.part === p);
    return { name: `P${p}`, label: d?.label ?? `Part ${p}`, score: Math.round(d?.score ?? 0) };
  });
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <RadarChart data={rows} outerRadius="74%">
          <PolarGrid stroke="#e2e8f0" />
          <PolarAngleAxis dataKey="name" tick={{ fill: "#334155", fontSize: 12, fontWeight: 700 }} />
          <PolarRadiusAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 10 }} angle={90} />
          <Tooltip
            contentStyle={{ borderRadius: 12, borderColor: "#cbd5e1", fontSize: 13 }}
            formatter={(v) => [`${v}/100`, "Độ chính xác"]}
            labelFormatter={(_, p) => (p?.[0]?.payload as { label: string } | undefined)?.label ?? ""}
          />
          <Radar dataKey="score" stroke="#0d9488" strokeWidth={2.5} fill="#14b8a6" fillOpacity={0.28} />
        </RadarChart>
      </ResponsiveContainer>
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
