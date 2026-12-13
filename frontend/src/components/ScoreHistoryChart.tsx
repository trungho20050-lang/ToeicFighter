"use client";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Dashboard } from "@/types/toeic";

export function ScoreHistoryChart({ data, height = 280 }: { data: Dashboard["scoreHistory"]; height?: number }) {
  const rows = data.map((d) => ({ ...d, date: new Date(d.date).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" }) }));
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer>
        <LineChart data={rows}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" />
          <YAxis domain={[0, 990]} />
          <Tooltip />
          <Legend />
          <Line type="monotone" dataKey="total" name="Tổng" stroke="#4f46e5" strokeWidth={3} dot />
          <Line type="monotone" dataKey="listen" name="Listening" stroke="#14b8a6" />
          <Line type="monotone" dataKey="read" name="Reading" stroke="#f59e0b" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
