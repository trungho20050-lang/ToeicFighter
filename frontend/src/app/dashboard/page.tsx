"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Flame, Target, CalendarClock, Layers, BookX, Zap, Compass, ArrowRight,
  CheckCircle2, Trophy, PlayCircle, TrendingUp, Pencil, Sparkles,
} from "lucide-react";
import { api } from "@/lib/api";
import { ErrorBox, Modal, PageHeader, Spinner, Stat } from "@/components/ui";
import { Radar7PartsChart } from "@/components/Charts";
import { ScoreHistoryChart } from "@/components/ScoreHistoryChart";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";
import type { Dashboard, User } from "@/types/toeic";

const GOAL_PRESETS = [550, 650, 750, 850, 900];
const EXAM_DATE_FMT = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export default function DashboardPage() {
  const qc = useQueryClient();
  const { user, setUser } = useAuthStore();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => api.get<Dashboard>("/analytics/dashboard") });

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [targetInput, setTargetInput] = useState("650");
  const [examDateInput, setExamDateInput] = useState("");

  useEffect(() => {
    if (q.data?.user) setUser(q.data.user);
  }, [q.data?.user, setUser]);

  const openGoalModal = () => {
    const currentTarget = q.data?.targetScore ?? user?.targetScore ?? 650;
    const currentDate = q.data?.user?.examDate ?? user?.examDate ?? "";
    setTargetInput(String(currentTarget));
    setExamDateInput(currentDate ? currentDate.slice(0, 10) : "");
    setGoalModalOpen(true);
  };

  const goalMut = useMutation({
    mutationFn: () => {
      const parsedScore = Math.max(250, Math.min(990, Math.round((Number(targetInput) || 650) / 5) * 5));
      return api.put<User>("/users/me/goals", {
        targetScore: parsedScore,
        examDate: examDateInput.trim() ? examDateInput.trim() : null,
      });
    },
    onSuccess: (updatedUser) => {
      setUser(updatedUser);
      setGoalModalOpen(false);
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
  });

  if (q.isLoading) return <Spinner />;
  if (q.isError || !q.data) return <ErrorBox error={q.error} />;
  const d = q.data;
  const gap = d.targetScore && d.latestScore !== null ? d.targetScore - d.latestScore : null;
  const pct = d.targetScore && d.latestScore !== null ? Math.min(100, Math.round((d.latestScore / d.targetScore) * 100)) : 0;
  const totalCards = d.totalFlashcards ?? d.dueFlashcards;
  const totalMistakes = d.totalMistakes ?? d.dueMistakes;
  const radarByPart = new Map(d.radar.map((r) => [r.part, r]));

  const formattedExamDate = d.user?.examDate ? EXAM_DATE_FMT.format(new Date(d.user.examDate)) : null;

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
          className="flex items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-brand-700 to-brand-600 p-5 text-white shadow-card transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-card-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 transition-colors hover:bg-amber-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
        >
          <span className="font-semibold">Bạn có một phiên thi đang làm dở được lưu tự động.</span>
          <span className="btn-accent text-xs">
            Tiếp tục làm bài <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </Link>
      )}

      {/* Row 1: Bento KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card flex flex-col justify-between gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Điểm gần nhất</span>
            <TrendingUp className="h-4 w-4 text-brand-600" aria-hidden="true" />
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-extrabold tabular-nums text-brand-700">
                {d.latestScore ?? "—"}
              </span>
              {d.targetScore && <span className="font-mono text-xs text-slate-400">/ {d.targetScore}</span>}
            </div>
            {typeof d.bestScore === "number" && d.bestScore !== d.latestScore && (
              <span className="rounded-full bg-brand-50 px-2 py-0.5 font-mono text-[11px] font-bold text-brand-700 tabular-nums">
                Cao nhất: {d.bestScore}
              </span>
            )}
          </div>
          {d.targetScore && d.latestScore !== null ? (
            <div className="space-y-1.5">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600 transition-[width] duration-300" style={{ width: `${pct}%` }} />
              </div>
              <div className="flex items-center gap-1 text-xs font-medium text-slate-500">
                {gap !== null && gap <= 0 ? (
                  <>
                    <Trophy className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" /> Đã đạt mục tiêu
                  </>
                ) : (
                  `Còn ${gap} điểm đến mục tiêu`
                )}
              </div>
            </div>
          ) : (
            <div className="text-xs font-medium text-slate-500">Chưa có bài thi chấm điểm</div>
          )}
        </div>

        <Stat
          label="Điểm mục tiêu"
          value={d.targetScore ?? "—"}
          hint="Thang điểm TOEIC 990"
          accent="text-slate-900"
          icon={<Target className="h-4 w-4 text-brand-600" aria-hidden="true" />}
          action={
            <button
              type="button"
              onClick={openGoalModal}
              aria-label="Chỉnh sửa điểm mục tiêu và ngày thi"
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" /> Sửa
            </button>
          }
        />

        <Stat
          label="Đến ngày thi"
          value={d.daysToExam !== null ? `${d.daysToExam} ngày` : "Chưa đặt"}
          hint={formattedExamDate ? `Ngày thi: ${formattedExamDate}` : "Đặt ngày thi để theo dõi"}
          accent={d.daysToExam !== null ? "text-slate-900" : "text-xl font-bold text-slate-500"}
          icon={<CalendarClock className="h-4 w-4 text-slate-400" aria-hidden="true" />}
          action={
            <button
              type="button"
              onClick={openGoalModal}
              className="cursor-pointer rounded-lg px-2 py-1 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {formattedExamDate ? "Đổi lịch" : "Đặt lịch →"}
            </button>
          }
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
          icon={
            <Flame
              className={cn(
                "h-4 w-4",
                d.studiedToday ? "text-accent-600" : d.streakAtRisk ? "text-amber-500" : "text-slate-400",
              )}
              aria-hidden="true"
            />
          }
        />
      </div>

      {/* Row 2: Balanced Bento Action Row (6 + 3 + 3) */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Link
          href="/daily-sprint"
          className="card-interactive flex flex-col justify-between gap-4 border-brand-200 bg-gradient-to-br from-brand-50/90 via-white to-accent-50/40 lg:col-span-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <span className="badge bg-accent-100 text-accent-700">
                <Zap className="h-3.5 w-3.5" aria-hidden="true" /> Gói học trọng tâm hôm nay
              </span>
              <h2 className="text-xl font-extrabold text-slate-900">Daily Sprint 15 phút</h2>
              <div className="flex flex-wrap gap-1.5 pt-0.5 text-xs font-semibold text-slate-600">
                <span className="rounded-lg border border-brand-100 bg-white/90 px-2.5 py-1">1. Flashcard</span>
                <span className="rounded-lg border border-brand-100 bg-white/90 px-2.5 py-1">2. Lỗi sai</span>
                <span className="rounded-lg border border-brand-100 bg-white/90 px-2.5 py-1">3. 6 câu điểm yếu</span>
              </div>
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
            <span className="flex items-center gap-1 text-brand-700">
              Vào học <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
        </Link>

        <Link href="/flashcards" className="card-interactive flex flex-col justify-between gap-3 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <span
              className={cn(
                "badge",
                d.dueFlashcards > 0 ? "bg-brand-100 text-brand-800" : "bg-emerald-100 text-emerald-700",
              )}
            >
              {d.dueFlashcards > 0 ? "Cần ôn" : "Hoàn tất"}
            </span>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Flashcard SRS</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-extrabold tabular-nums text-brand-700">
                {d.dueFlashcards}
              </span>
              <span className="text-sm font-semibold text-slate-600">thẻ đến hạn</span>
            </div>
            <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Tổng {totalCards} thẻ trong kho SM-2
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs font-bold text-brand-700">
            <span>{d.dueFlashcards > 0 ? "Ôn ngay" : "Mở kho thẻ"}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        </Link>

        <Link href="/mistakes" className="card-interactive flex flex-col justify-between gap-3 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <BookX className="h-5 w-5" aria-hidden="true" />
            </div>
            <span
              className={cn(
                "badge",
                d.dueMistakes > 0 ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700",
              )}
            >
              {d.dueMistakes > 0 ? "Cần luyện" : "Sạch lỗi"}
            </span>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Sổ tay lỗi sai</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="font-mono text-3xl font-extrabold tabular-nums text-rose-600">
                {d.dueMistakes}
              </span>
              <span className="text-sm font-semibold text-slate-600">câu cần luyện bù</span>
            </div>
            <div className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Tổng {totalMistakes} lỗi đã ghi nhận
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs font-bold text-brand-700">
            <span>{d.dueMistakes > 0 ? "Luyện bù" : "Xem sổ lỗi"}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        </Link>
      </div>

      {/* Row 3: Charts Bento */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900">Biểu đồ Radar 7 Part</h3>
              <p className="text-xs text-slate-500">Độ chính xác trung bình theo từng Part</p>
            </div>
            <Link href="/analytics" className="shrink-0 text-xs font-bold text-brand-700 hover:underline">
              Chi tiết Pace →
            </Link>
          </div>
          {d.radar?.length ? (
            <Radar7PartsChart data={d.radar} />
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">Chưa có dữ liệu. Hãy làm bài thi đầu tiên!</p>
          )}
        </div>

        <div className="card space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-bold text-slate-900">Xu hướng điểm 990</h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {d.scoreHistory.length} lượt chấm điểm · Mục tiêu {d.targetScore ?? 650}
              </p>
            </div>
            <Link href="/exams" className="shrink-0 text-xs font-bold text-brand-700 hover:underline">
              Kho đề thi →
            </Link>
          </div>
          {d.scoreHistory?.length ? (
            <ScoreHistoryChart data={d.scoreHistory} targetScore={d.targetScore} />
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">Chưa có lịch sử điểm quy đổi 990.</p>
          )}
        </div>
      </div>

      {/* Row 4: Top Weaknesses */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-bold text-slate-900">
            <Target className="h-5 w-5 text-rose-600" aria-hidden="true" /> Top 3 điểm yếu cần ưu tiên
          </h3>
          <Link href="/placement" className="text-xs font-bold text-brand-700 hover:underline">
            Đánh giá lại
          </Link>
        </div>
        {d.topWeaknesses?.length ? (
          <div className="grid gap-3 md:grid-cols-3">
            {d.topWeaknesses.map((w, i) => {
              const radarPt = radarByPart.get(w.part);
              const acc = radarPt ? Math.round(radarPt.score) : null;
              return (
                <div
                  key={w.part}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-rose-200/80 bg-rose-50/60 p-4 text-sm"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-rose-900">
                        <span className="rounded-md bg-rose-600 px-1.5 py-0.5 font-mono text-[11px] text-white">
                          #{i + 1}
                        </span>
                        Part {w.part} — {w.label}
                      </span>
                      {acc !== null && (
                        <span className="rounded-full bg-white px-2 py-0.5 font-mono text-xs font-bold text-rose-700 shadow-sm tabular-nums">
                          {acc}%
                        </span>
                      )}
                    </div>
                    {acc !== null && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-rose-100">
                        <div
                          className="h-full rounded-full bg-rose-500 transition-[width] duration-300"
                          style={{ width: `${Math.max(4, Math.min(100, acc))}%` }}
                        />
                      </div>
                    )}
                    <p className="text-xs leading-relaxed text-slate-700">{w.reason}</p>
                  </div>
                  <Link
                    href="/daily-sprint"
                    className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 hover:underline"
                  >
                    Luyện khắc phục <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            Chưa có đủ dữ liệu điểm yếu.{" "}
            <Link href="/placement" className="font-semibold text-brand-700 hover:underline">
              Làm bài Placement 15 phút
            </Link>
          </p>
        )}
      </div>

      {/* Edit Target Score & Exam Date Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title="Cập nhật mục tiêu & lịch thi"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            goalMut.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="goal-target-score" className="label">
              Điểm mục tiêu TOEIC (250–990)
            </label>
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {GOAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTargetInput(String(preset))}
                  className={cn(
                    "cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-xs font-bold transition-colors",
                    Number(targetInput) === preset
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-brand-300 hover:bg-brand-50",
                  )}
                >
                  {preset}
                </button>
              ))}
            </div>
            <input
              id="goal-target-score"
              name="targetScore"
              type="number"
              inputMode="numeric"
              min={250}
              max={990}
              step={5}
              required
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="input font-mono font-bold tabular-nums"
              placeholder="Ví dụ: 650…"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="goal-exam-date" className="label mb-0">
                Ngày dự kiến thi
              </label>
              {examDateInput && (
                <button
                  type="button"
                  onClick={() => setExamDateInput("")}
                  className="cursor-pointer text-xs font-semibold text-rose-600 hover:underline"
                >
                  Xóa ngày thi
                </button>
              )}
            </div>
            <input
              id="goal-exam-date"
              name="examDate"
              type="date"
              value={examDateInput}
              onChange={(e) => setExamDateInput(e.target.value)}
              className="input mt-1.5 font-mono"
            />
            <p className="mt-1 text-xs text-slate-500">
              Hệ thống sẽ đếm ngược số ngày còn lại theo múi giờ Việt Nam (UTC+7).
            </p>
          </div>

          {goalMut.isError && <ErrorBox error={goalMut.error} />}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setGoalModalOpen(false)}
              className="btn-secondary"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={goalMut.isPending}
              className="btn-primary"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {goalMut.isPending ? "Đang lưu…" : "Lưu mục tiêu"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
