"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Flame, Target, CalendarClock, Layers, BookX, Zap, Compass, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { ErrorBox, PageHeader, Spinner, Stat } from "@/components/ui";
import { Radar7PartsChart } from "@/components/Charts";
import { ScoreHistoryChart } from "@/components/ScoreHistoryChart";
import { useAuthStore } from "@/stores/authStore";
import type { Dashboard } from "@/types/toeic";

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/analytics/dashboard") });
  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox error={q.error} />;
  const d = q.data;
  const gap = d.targetScore && d.latestScore !== null ? d.targetScore - d.latestScore : null;

  return (
    <div className="space-y-6">
      <PageHeader title={`Xin chào, ${d.user?.fullName ?? user?.fullName ?? ""} 👋`} subtitle="Hôm nay bạn muốn luyện gì?" />

      {!d.user?.hasCompletedPlacement && (
        <Link href="/placement" className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-brand-600 to-teal-500 p-5 text-white shadow">
          <div><div className="text-lg font-bold">Làm bài Placement 15 phút</div><div className="text-sm text-white/80">Xác định trình độ và nhận lộ trình 30 ngày cá nhân hóa.</div></div>
          <ArrowRight className="h-6 w-6" />
        </Link>
      )}
      {d.activeAttemptId && (
        <Link href={`/exam/${d.activeAttemptId}`} className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <span className="font-semibold">Bạn có bài đang làm dở</span><span className="btn-primary">Tiếp tục</span>
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Điểm gần nhất" value={d.latestScore ?? "—"} hint={gap !== null ? (gap > 0 ? `Còn ${gap} điểm đến mục tiêu` : "Đã đạt mục tiêu 🎉") : "Chưa có bài thi"} accent="text-brand-700" />
        <Stat label="Điểm mục tiêu" value={d.targetScore ?? "—"} accent="text-teal-600" />
        <Stat label="Đến ngày thi" value={d.daysToExam !== null ? `${d.daysToExam} ngày` : "—"} />
        <div className="card"><div className="flex items-center gap-1 text-sm text-slate-500"><Flame className="h-4 w-4 text-orange-500" /> Streak</div>
          <div className="mt-1 text-3xl font-extrabold text-orange-500">{d.streakDays} ngày</div></div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/daily-sprint" className="card flex items-center gap-3 transition hover:shadow-md">
          <Zap className="h-8 w-8 text-amber-500" /><div><div className="font-bold">Daily Sprint</div><div className="text-sm text-slate-500">{d.dailySprintDoneToday ? "Đã hoàn thành hôm nay ✅" : "Chưa làm hôm nay"}</div></div>
        </Link>
        <Link href="/flashcards" className="card flex items-center gap-3 transition hover:shadow-md">
          <Layers className="h-8 w-8 text-brand-600" /><div><div className="font-bold">Flashcard</div><div className="text-sm text-slate-500">{d.dueFlashcards} thẻ đến hạn</div></div>
        </Link>
        <Link href="/mistakes" className="card flex items-center gap-3 transition hover:shadow-md">
          <BookX className="h-8 w-8 text-rose-500" /><div><div className="font-bold">Sổ lỗi sai</div><div className="text-sm text-slate-500">{d.dueMistakes} câu cần ôn</div></div>
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card"><h3 className="mb-2 font-bold">Radar 7 Part</h3>
          {d.radar?.length ? <Radar7PartsChart data={d.radar} /> : <p className="py-10 text-center text-sm text-slate-500">Chưa có dữ liệu. Hãy làm một bài thi!</p>}
        </div>
        <div className="card"><h3 className="mb-2 font-bold">Lịch sử điểm</h3>
          {d.scoreHistory?.length ? <ScoreHistoryChart data={d.scoreHistory} /> : <p className="py-10 text-center text-sm text-slate-500">Chưa có bài thi nào.</p>}
        </div>
      </div>

      <div className="card">
        <h3 className="mb-3 flex items-center gap-2 font-bold"><Target className="h-5 w-5 text-rose-500" /> Điểm yếu cần ưu tiên</h3>
        {d.topWeaknesses?.length ? (
          <ul className="space-y-2">{d.topWeaknesses.map((w, i) => (
            <li key={i} className="rounded-xl bg-rose-50 p-3 text-sm"><b>Part {w.part} – {w.label}:</b> {w.reason}</li>
          ))}</ul>
        ) : <p className="text-sm text-slate-500">Chưa xác định. <Link href="/placement" className="font-semibold text-brand-600"><Compass className="mr-1 inline h-4 w-4" />Làm Placement</Link></p>}
      </div>
      <p className="flex items-center gap-1 text-xs text-slate-400"><CalendarClock className="h-3 w-3" /> Cập nhật theo thời gian thực</p>
    </div>
  );
}
