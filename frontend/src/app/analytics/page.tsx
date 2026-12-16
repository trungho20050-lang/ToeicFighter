"use client";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/api";
import { ErrorBox, PageHeader, Spinner } from "@/components/ui";
import { PaceTrackerChart, Radar7PartsChart } from "@/components/Charts";
import { ScoreHistoryChart } from "@/components/ScoreHistoryChart";
import type { Dashboard, Pace, RadarPoint } from "@/types/toeic";

export default function AnalyticsPage() {
  const radar = useQuery({ queryKey: ["radar"], queryFn: () => api.get<RadarPoint[]>("/analytics/radar-7parts") });
  const pace = useQuery({ queryKey: ["pace"], queryFn: () => api.get<Pace>("/analytics/pace") });
  const dash = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/analytics/dashboard") });
  if (radar.isLoading || pace.isLoading || dash.isLoading) return <Spinner />;
  const err = radar.error || pace.error || dash.error;
  if (err) return <ErrorBox error={err} />;
  const p = pace.data;

  return (
    <div className="space-y-6">
      <PageHeader title="Phân tích & Pace" subtitle="Hiểu điểm mạnh, điểm yếu và tốc độ làm bài của bạn." />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card"><h3 className="mb-2 font-bold">Radar 7 Part</h3>{radar.data && <Radar7PartsChart data={radar.data} />}</div>
        <div className="card">
          <h3 className="mb-2 font-bold text-slate-900">Lịch sử điểm</h3>
          {dash.data?.scoreHistory?.length ? (
            <ScoreHistoryChart data={dash.data.scoreHistory} targetScore={dash.data.targetScore} />
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">Chưa có dữ liệu.</p>
          )}
        </div>
      </div>
      <div className="card"><h3 className="mb-3 font-bold">Pace Tracker (giây/câu theo Part)</h3>{p && <PaceTrackerChart parts={p.parts} />}</div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-3 font-bold">Câu làm lâu nhất</h3>
          {p?.slowest?.length ? (
            <ul className="space-y-2">{p.slowest.map((s) => (
              <li key={s.questionId} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3 text-sm">
                <span className="line-clamp-2"><b>Part {s.partNumber}:</b> {s.content || "(câu nghe)"}</span>
                <span className="badge shrink-0 bg-rose-100 font-mono tabular-nums text-rose-700">{s.timeSpentSec}s</span>
              </li>))}</ul>
          ) : <p className="text-sm text-slate-500">Chưa có dữ liệu.</p>}
        </div>
        <div className="card">
          <h3 className="mb-3 font-bold">Tần suất loại bẫy</h3>
          {p?.trapFrequency?.length ? (
            <div style={{ height: Math.max(200, p.trapFrequency.length * 36) }}>
              <ResponsiveContainer>
                <BarChart data={p.trapFrequency} layout="vertical" margin={{ left: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="trapNameVi" width={170} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Số lần" fill="#0d9488" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="text-sm text-slate-500">Chưa có dữ liệu.</p>}
        </div>
      </div>
    </div>
  );
}
