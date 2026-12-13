"use client";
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
        <RadarChart data={rows} outerRadius="75%">
          <PolarGrid stroke="#e2e8f0" />
          <PolarAngleAxis dataKey="name" tick={{ fill: "#475569", fontSize: 12, fontWeight: 600 }} />
          <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} angle={90} />
          <Tooltip formatter={(v) => [`${v}/100`, "Điểm"]} labelFormatter={(_, p) => (p?.[0]?.payload as { label: string } | undefined)?.label ?? ""} />
          <Radar dataKey="score" stroke="#4f46e5" fill="#6366f1" fillOpacity={0.35} />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PaceTrackerChart({ parts, height = 280 }: { parts: Pace["parts"]; height?: number }) {
  const rows = parts.map((p) => ({
    name: `P${p.part}`, avg: Math.round(p.avgSec), bench: p.benchmarkSec,
    warn: p.status === "SLOW" || (p.part === 5 && p.avgSec > 30) || (p.part === 7 && p.avgSec > 65),
  }));
  return (
    <div>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer>
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" />
            <YAxis unit="s" />
            <Tooltip formatter={(v, n) => [`${v}s`, n === "avg" ? "Trung bình" : "Chuẩn"]} />
            <Bar dataKey="bench" name="bench" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
            <Bar dataKey="avg" name="avg" radius={[6, 6, 0, 0]}>
              {rows.map((r, i) => <Cell key={i} fill={r.warn ? "#f43f5e" : "#14b8a6"} />)}
            </Bar>
            <ReferenceLine y={30} stroke="#f59e0b" strokeDasharray="4 4" />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-500">
        <span><i className="mr-1 inline-block h-2 w-3 rounded bg-slate-300" />Chuẩn</span>
        <span><i className="mr-1 inline-block h-2 w-3 rounded bg-teal-500" />Của bạn</span>
        <span><i className="mr-1 inline-block h-2 w-3 rounded bg-rose-500" />Chậm (Part 5 &gt; 30s, Part 7 &gt; 65s)</span>
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {parts.filter((p) => p.warning).map((p) => (
          <li key={p.part} className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">⚠️ Part {p.part}: {p.warning}</li>
        ))}
      </ul>
    </div>
  );
}
