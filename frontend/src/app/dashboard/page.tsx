"use client";
import Link from "next/link";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Flame, Target, CalendarClock, Layers, BookX, Zap, Compass, ArrowRight,
  CheckCircle2, Trophy, PlayCircle, TrendingUp,
} from "lucide-react";
import { api } from "@/lib/api";
import { ErrorBox, PageHeader, Spinner, Stat } from "@/components/ui";
import { Radar7PartsChart } from "@/components/Charts";
import { ScoreHistoryChart } from "@/components/ScoreHistoryChart";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";
import type { Dashboard } from "@/types/toeic";

export default function DashboardPage() {
  const { user, setUser } = useAuthStore();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/analytics/dashboard") });
  useEffect(() => {
    if (q.data?.user) setUser(q.data.user);
  }, [q.data?.user, setUser]);
  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox error={q.error} />;
  const d = q.data;
  const gap = d.targetScore && d.latestScore !== null ? d.targetScore - d.latestScore : null;
  const pct = d.targetScore && d.latestScore !== null ? Math.min(100, Math.round((d.latestScore / d.targetScore) * 100)) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Xin chào, ${d.user?.fullName ?? user?.fullName ?? ""}`}
        subtitle="Tổng quan tiến độ luyện thi TOEIC theo điểm mù của bạn hôm nay."
        action={
          <Link href="/exams" className="btn-primary">
            <PlayCircle className="h-4 w-4" aria-hidden="true" /> Vào phòng thi
          </Link>
        }
      />

      {/* Contextual Alert Banners */}
      {!d.user?.hasCompletedPlacement && (
        <Link
          href="/placement"
          className="flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-600 p-5 text-white shadow-card transition hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-lg font-extrabold">
              <Compass className="h-5 w-5 text-brand-200" aria-hidden="true" /> Làm bài Placement thích ứng 15 phút
            </div>
            <div className="text-sm text-brand-100">Xác định năng lực 7 Part và tự động tạo lộ trình Daily Sprint 30 ngày.</div>
          </div>
          <ArrowRight className="h-6 w-6 shrink-0" aria-hidden="true" />
        </Link>
      )}

      {d.activeAttemptId && (
        <Link
          href={`/exam/${d.activeAttemptId}`}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 transition hover:bg-amber-100/70"
        >
          <span className="font-semibold">Bạn có một phiên thi đang làm dở được lưu tự động.</span>
          <span className="btn-accent text-xs">Tiếp tục làm bài <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></span>
        </Link>
      )}

      {/* Bento KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Điểm gần nhất</span>
            <TrendingUp className="h-4 w-4 text-brand-600" aria-hidden="true" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-3xl font-extrabold tabular-nums text-brand-700">{d.latestScore ?? "—"}</span>
            {d.targetScore && <span className="font-mono text-xs text-slate-400">/ {d.targetScore}</span>}
          </div>
          {d.targetScore && d.latestScore !== null ? (
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex items-center gap-1 text-xs font-medium text-slate-500">
                {gap !== null && gap <= 0 ? (
                  <><Trophy className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" /> Đã đạt mục tiêu</>
                ) : (
                  `Còn ${gap} điểm đến mục tiêu`
                )}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">Chưa có bài thi chấm điểm</div>
          )}
        </div>

        <Stat
          label="Điểm mục tiêu"
          value={d.targetScore ?? "—"}
          hint="Thang điểm TOEIC 990"
          accent="text-slate-900"
          icon={<Target className="h-4 w-4 text-brand-600" aria-hidden="true" />}
        />

        <Stat
          label="Đến ngày thi"
          value={d.daysToExam !== null ? `${d.daysToExam} ngày` : "—"}
          hint={d.user?.examDate ? new Date(d.user.examDate).toLocaleDateString("vi-VN") : "Chưa đặt lịch thi"}
          icon={<CalendarClock className="h-4 w-4 text-slate-400" aria-hidden="true" />}
        />

        <Stat
          label="Chuỗi ngày học"
          value={`${d.streakDays} ngày`}
          hint={
            d.studiedToday
              ? "Đã giữ chuỗi hôm nay!"
              : d.streakAtRisk
                ? "Học 1 bài hôm nay để giữ chuỗi!"
                : "Hoàn thành 1 bài để bắt đầu chuỗi"
          }
          accent={d.studiedToday ? "text-accent-600" : d.streakAtRisk ? "text-amber-600" : "text-slate-700"}
          icon={<Flame className={cn("h-4 w-4", d.studiedToday ? "text-accent-600" : d.streakAtRisk ? "text-amber-500" : "text-slate-400")} aria-hidden="true" />}
        />
      </div>

      {/* Bento Action Row (2 + 1 + 1) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Link
          href="/daily-sprint"
          className="card-interactive flex flex-col justify-between gap-4 border-brand-200 bg-gradient-to-br from-brand-50/90 via-white to-accent-50/40 lg:col-span-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <span className="badge bg-accent-100 text-accent-700">
                <Zap className="h-3.5 w-3.5" aria-hidden="true" /> Gói học trọng tâm hôm nay
              </span>
              <h2 className="text-xl font-extrabold text-slate-900">Daily Sprint 15 phút</h2>
              <p className="text-sm text-slate-600">
                Ôn Flashcard đến hạn → Luyện lại lỗi cũ → 6 câu đánh trúng điểm yếu nhất.
              </p>
            </div>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-600 text-white shadow-sm">
              <Zap className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-brand-100 pt-3 text-sm font-semibold">
            {d.dailySprintDoneToday ? (
              <span className="flex items-center gap-1.5 text-emerald-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Đã hoàn thành hôm nay
              </span>
            ) : (
              <span className="text-accent-700">Sẵn sàng bắt đầu ngay</span>
            )}
            <span className="flex items-center gap-1 text-brand-700">Vào học <ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
          </div>
        </Link>

        <Link href="/flashcards" className="card-interactive flex flex-col justify-between gap-3 lg:col-span-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="font-bold text-slate-900">Flashcard SRS</div>
            <div className="mt-0.5 text-sm text-slate-500">
              <span className="font-mono font-bold text-brand-700">{d.dueFlashcards}</span> thẻ đến hạn ôn SM-2
            </div>
          </div>
        </Link>

        <Link href="/mistakes" className="card-interactive flex flex-col justify-between gap-3 lg:col-span-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
            <BookX className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="font-bold text-slate-900">Sổ tay lỗi sai</div>
            <div className="mt-0.5 text-sm text-slate-500">
              <span className="font-mono font-bold text-rose-600">{d.dueMistakes}</span> câu cần luyện bù
            </div>
          </div>
        </Link>
      </div>

      {/* Charts Bento */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900">Biểu đồ Radar 7 Part</h3>
            <Link href="/analytics" className="text-xs font-semibold text-brand-700 hover:underline">Chi tiết Pace</Link>
          </div>
          {d.radar?.length ? (
            <Radar7PartsChart data={d.radar} />
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">Chưa có dữ liệu. Hãy làm bài thi đầu tiên!</p>
          )}
        </div>

        <div className="card space-y-2">
          <h3 className="font-bold text-slate-900">Xu hướng điểm 990</h3>
          {d.scoreHistory?.length ? (
            <ScoreHistoryChart data={d.scoreHistory} />
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">Chưa có lịch sử điểm quy đổi 990.</p>
          )}
        </div>
      </div>

      {/* Top Weaknesses */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-bold text-slate-900">
            <Target className="h-5 w-5 text-rose-600" aria-hidden="true" /> Top 3 điểm yếu cần ưu tiên
          </h3>
          <Link href="/placement" className="text-xs font-semibold text-brand-700 hover:underline">Đánh giá lại</Link>
        </div>
        {d.topWeaknesses?.length ? (
          <div className="grid gap-3 md:grid-cols-3">
            {d.topWeaknesses.map((w, i) => (
              <div key={i} className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-3.5 text-sm">
                <div className="font-bold text-rose-800">Part {w.part} — {w.label}</div>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">{w.reason}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            Chưa có đủ dữ liệu điểm yếu.{" "}
            <Link href="/placement" className="font-semibold text-brand-700 hover:underline">Làm bài Placement 15 phút</Link>
          </p>
        )}
      </div>
    </div>
  );
}
