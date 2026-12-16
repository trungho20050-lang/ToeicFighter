"use client";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ScoreHistoryItem } from "@/types/toeic";

interface ChartPoint extends ScoreHistoryItem {
  axisLabel: string;
  fullTime: string;
}

const SHORT_DATE_FMT = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
});

const FULL_TIME_FMT = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function ScoreTooltipContent({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: ChartPoint }[];
}) {
  const pt = payload?.[0]?.payload;
  if (!active || !pt) return null;
  return (
    <div className="min-w-[196px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-sm">
      <div className="font-bold text-slate-900">{pt.label || "Bài chấm điểm TOEIC"}</div>
      <div className="mt-0.5 text-[11px] text-slate-500">{pt.fullTime}</div>
      <div className="mt-2 space-y-1 border-t border-slate-100 pt-2 font-mono tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-sans font-semibold text-slate-700">
            <span className="h-0.5 w-3 rounded-full bg-brand-600" aria-hidden="true" />
            Tổng điểm
          </span>
          <span className="font-extrabold text-brand-700">{pt.total} / 990</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-sans text-slate-600">
            <span className="w-3 border-t-2 border-dashed border-sky-600" aria-hidden="true" />
            Listening
          </span>
          <span className="font-bold text-sky-700">{pt.listen} / 495</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 font-sans text-slate-600">
            <span className="w-3 border-t-2 border-dotted border-accent-600" aria-hidden="true" />
            Reading
          </span>
          <span className="font-bold text-accent-700">{pt.read} / 495</span>
        </div>
      </div>
    </div>
  );
}

export function ScoreHistoryChart({
  data,
  targetScore,
  height = 250,
}: {
  data: ScoreHistoryItem[];
  targetScore?: number | null;
  height?: number;
}) {
  const baseDates = data.map((d) => {
    const dt = new Date(d.submittedAt || d.date);
    return Number.isNaN(dt.getTime()) ? d.date : SHORT_DATE_FMT.format(dt);
  });

  const totalsByDay = new Map<string, number>();
  for (const label of baseDates) {
    totalsByDay.set(label, (totalsByDay.get(label) ?? 0) + 1);
  }

  const seenPerDay = new Map<string, number>();
  const rows: ChartPoint[] = data.map((d, i) => {
    const dayLabel = baseDates[i];
    const occ = (seenPerDay.get(dayLabel) ?? 0) + 1;
    seenPerDay.set(dayLabel, occ);
    const hasMultiple = (totalsByDay.get(dayLabel) ?? 0) > 1;
    const rawDt = new Date(d.submittedAt || d.date);
    const fullTime = Number.isNaN(rawDt.getTime())
      ? dayLabel
      : d.submittedAt
        ? FULL_TIME_FMT.format(rawDt)
        : dayLabel;

    return {
      ...d,
      axisLabel: hasMultiple ? `${dayLabel} · #${occ}` : dayLabel,
      fullTime,
    };
  });

  return (
    <div className="space-y-3">
      <div style={{ height }} className="w-full">
        <ResponsiveContainer>
          <ComposedChart data={rows} margin={{ top: 10, right: 12, bottom: 2, left: -4 }}>
            <defs>
              <linearGradient id="scoreTotalFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0d9488" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#0d9488" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis
              dataKey="axisLabel"
              tick={{ fill: "#64748b", fontSize: 11 }}
              axisLine={{ stroke: "#cbd5e1" }}
              tickLine={false}
              interval="preserveStartEnd"
              padding={{ left: 10, right: 10 }}
            />
            <YAxis
              domain={[0, 990]}
              ticks={[0, 250, 500, 750, 990]}
              width={38}
              tick={{ fill: "#64748b", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<ScoreTooltipContent />} />
            {typeof targetScore === "number" && targetScore > 0 && (
              <ReferenceLine
                y={targetScore}
                stroke="#0f766e"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: `Mục tiêu ${targetScore}`,
                  position: "insideTopRight",
                  fill: "#0f766e",
                  fontSize: 11,
                  fontWeight: 700,
                }}
              />
            )}
            <Area
              type="monotone"
              dataKey="total"
              name="Tổng (990)"
              stroke="#0d9488"
              strokeWidth={2.5}
              fill="url(#scoreTotalFill)"
              dot={{ r: 4, fill: "#0d9488", stroke: "#ffffff", strokeWidth: 2 }}
              activeDot={{ r: 6, fill: "#0f766e", stroke: "#ffffff", strokeWidth: 2 }}
            />
            <Line
              type="monotone"
              dataKey="listen"
              name="Listening"
              stroke="#0284c7"
              strokeWidth={2}
              strokeDasharray="6 3"
              dot={{ r: 3, fill: "#0284c7", stroke: "#ffffff", strokeWidth: 1.5 }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="read"
              name="Reading"
              stroke="#ea580c"
              strokeWidth={2}
              strokeDasharray="2 3"
              dot={{ r: 3, fill: "#ea580c", stroke: "#ffffff", strokeWidth: 1.5 }}
              activeDot={{ r: 5 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded-full bg-brand-600" aria-hidden="true" />
          Tổng (990)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-sky-600" aria-hidden="true" />
          Listening
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dotted border-accent-600" aria-hidden="true" />
          Reading
        </span>
        {typeof targetScore === "number" && targetScore > 0 && (
          <span className="inline-flex items-center gap-1.5 text-brand-700">
            <span className="w-4 border-t-2 border-dashed border-brand-700" aria-hidden="true" />
            Mục tiêu ({targetScore})
          </span>
        )}
      </div>
    </div>
  );
}
