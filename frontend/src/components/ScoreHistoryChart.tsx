"use client";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard } from "@/types/toeic";

export function ScoreHistoryChart({ data, height = 280 }: { data: Dashboard["scoreHistory"]; height?: number }) {
  const rows = data.map((d) => ({
    ...d,
    date: new Date(d.date).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }),
  }));
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <LineChart data={rows}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" tick={{ fill: "#64748b", fontSize: 12 }} />
          <YAxis domain={[0, 990]} tick={{ fill: "#64748b", fontSize: 12 }} />
          <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#cbd5e1", fontSize: 13 }} />
          <Legend />
          <Line type="monotone" dataKey="total" name="Tổng (990)" stroke="#0d9488" strokeWidth={3} dot={{ r: 4 }} />
          <Line type="monotone" dataKey="listen" name="Listening" stroke="#2dd4bf" strokeWidth={2} />
          <Line type="monotone" dataKey="read" name="Reading" stroke="#ea580c" strokeWidth={2} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
