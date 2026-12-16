"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Award,
  BookOpen,
  Crown,
  Eye,
  Flame,
  Gauge,
  Mail,
  Phone,
  Search,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { Empty, ErrorBox, Modal, PageHeader, Spinner, Stat } from "@/components/ui";
import { useAuthStore } from "@/stores/authStore";
import { cn, errMsg } from "@/lib/utils";
import type { AdminUserActivityStatus, AdminUserItem, AdminUsersResponse } from "@/types/toeic";

const ACTIVITY_META: Record<
  AdminUserActivityStatus,
  { label: string; badgeCls: string; dotCls: string }
> = {
  ONLINE: {
    label: "Đang online",
    badgeCls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    dotCls: "bg-emerald-500 animate-pulse",
  },
  ACTIVE_TODAY: {
    label: "Học hôm nay",
    badgeCls: "bg-brand-50 text-brand-700 border border-brand-200",
    dotCls: "bg-brand-500",
  },
  RECENT: {
    label: "Gần đây",
    badgeCls: "bg-amber-50 text-amber-800 border border-amber-200",
    dotCls: "bg-amber-500",
  },
  INACTIVE: {
    label: "Chưa hoạt động",
    badgeCls: "bg-slate-100 text-slate-600 border border-slate-200",
    dotCls: "bg-slate-400",
  },
};

const DATE_TIME_FMT = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const DATE_FMT = new Intl.DateTimeFormat("vi-VN", {
  timeZone: "Asia/Ho_Chi_Minh",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

function fmtTime(iso: string | null): string {
  if (!iso) return "Chưa ghi nhận";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "Chưa ghi nhận" : DATE_TIME_FMT.format(d);
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : DATE_FMT.format(d);
}

export default function AdminUsersPage() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const [search, setSearch] = useState("");
  const [activityFilter, setActivityFilter] = useState("ALL");
  const [providerFilter, setProviderFilter] = useState("ALL");
  const [tierFilter, setTierFilter] = useState("ALL");
  const [detailUser, setDetailUser] = useState<AdminUserItem | null>(null);
  const [actionError, setActionError] = useState("");

  const usersQ = useQuery({
    queryKey: ["admin-users", search, activityFilter, providerFilter, tierFilter],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (search.trim()) sp.set("q", search.trim());
      if (activityFilter !== "ALL") sp.set("activity", activityFilter);
      if (providerFilter !== "ALL") sp.set("provider", providerFilter);
      if (tierFilter !== "ALL") sp.set("tier", tierFilter);
      return api.get<AdminUsersResponse>(`/admin/users?${sp.toString()}`);
    },
    enabled: user?.role === "ADMIN",
    refetchInterval: 30_000,
  });

  const tierMut = useMutation({
    mutationFn: ({ userId, tier }: { userId: number; tier: "FREE" | "PRO" }) =>
      api.patch("/admin/users", { userId, tier }),
    onSuccess: () => {
      setActionError("");
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => setActionError(errMsg(err)),
  });

  if (user?.role !== "ADMIN") {
    return (
      <div className="card mx-auto max-w-lg py-10 text-center">
        <ShieldAlert className="mx-auto mb-3 h-10 w-10 text-rose-500" aria-hidden="true" />
        <h2 className="text-lg font-extrabold text-slate-900">Chỉ dành cho Quản trị viên</h2>
        <p className="mt-1 text-sm text-slate-500">
          Khu vực Quản lý người dùng chỉ mở cho tài khoản Admin.
        </p>
      </div>
    );
  }

  const summary = usersQ.data?.summary;
  const items = usersQ.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Quản lý người dùng (Users)"
        subtitle="Theo dõi thông tin học viên, trạng thái hoạt động, tiến độ đã học (đề thi, Flashcard SRS, lỗi sai) và điểm Test nhanh TOEIC."
      />

      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            label="Tổng người dùng"
            value={summary.totalUsers}
            hint="Tất cả tài khoản Google & ToeicPulse"
            icon={<Users className="h-4 w-4 text-brand-600" aria-hidden="true" />}
          />
          <Stat
            label="Hoạt động hôm nay"
            value={summary.activeToday}
            hint={`${summary.onlineNow} người đang online (15p gần nhất)`}
            accent="text-emerald-700"
            icon={<Activity className="h-4 w-4 text-emerald-600" aria-hidden="true" />}
          />
          <Stat
            label="Đã làm Test nhanh"
            value={summary.completedQuickTest}
            hint="Có điểm quy đổi 990 & Radar 7 Part"
            accent="text-accent-600"
            icon={<Gauge className="h-4 w-4 text-accent-600" aria-hidden="true" />}
          />
          <Stat
            label="Tài khoản PRO"
            value={summary.proUsers}
            hint="Mở khóa toàn bộ tính năng nâng cao"
            accent="text-brand-700"
            icon={<Crown className="h-4 w-4 text-brand-600" aria-hidden="true" />}
          />
        </div>
      )}

      {/* Search & Filters */}
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo họ tên, email, SĐT hoặc trình độ…"
            aria-label="Tìm kiếm người dùng"
            className="input pl-9 text-sm"
          />
        </div>
        <select
          value={activityFilter}
          onChange={(e) => setActivityFilter(e.target.value)}
          aria-label="Lọc theo trạng thái hoạt động"
          className="input w-full text-sm sm:w-44"
        >
          <option value="ALL">Mọi trạng thái</option>
          <option value="ONLINE">Đang online</option>
          <option value="ACTIVE_TODAY">Học hôm nay</option>
          <option value="RECENT">7 ngày gần đây</option>
          <option value="INACTIVE">Chưa hoạt động</option>
        </select>
        <select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          aria-label="Lọc theo nguồn đăng nhập"
          className="input w-full text-sm sm:w-40"
        >
          <option value="ALL">Mọi nguồn</option>
          <option value="GOOGLE">Google</option>
          <option value="LOCAL">ToeicPulse</option>
        </select>
        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
          aria-label="Lọc theo gói tài khoản"
          className="input w-full text-sm sm:w-36"
        >
          <option value="ALL">Mọi gói</option>
          <option value="FREE">FREE</option>
          <option value="PRO">PRO</option>
        </select>
      </div>

      {actionError && <ErrorBox error={actionError} />}

      {usersQ.isLoading ? (
        <Spinner />
      ) : usersQ.isError ? (
        <ErrorBox error={usersQ.error} />
      ) : !items.length ? (
        <Empty>Không tìm thấy người dùng nào khớp với bộ lọc hiện tại.</Empty>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[1040px] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Người dùng</th>
                <th className="px-4 py-3.5">Hoạt động</th>
                <th className="px-4 py-3.5">Tiến độ đã học</th>
                <th className="px-4 py-3.5">Điểm Test nhanh</th>
                <th className="px-4 py-3.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((u) => {
                const act = ACTIVITY_META[u.activityStatus];
                return (
                  <tr key={u.userId} className="align-top transition-colors hover:bg-slate-50/75">
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-slate-900">{u.fullName}</span>
                        {u.role === "ADMIN" && (
                          <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                            ADMIN
                          </span>
                        )}
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-bold",
                            u.tier === "PRO"
                              ? "bg-accent-100 text-accent-700"
                              : "border border-slate-200 bg-slate-100 text-slate-600",
                          )}
                        >
                          {u.tier}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {u.authProvider === "GOOGLE" ? "Google" : "ToeicPulse"}
                        </span>
                        {!u.profileCompleted && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Chờ đủ hồ sơ
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{u.email}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="h-3 w-3 text-slate-400" aria-hidden="true" />
                          {u.phoneLocal || "Chưa có SĐT"}
                        </span>
                        {u.phoneLocal && (
                          <span
                            className={cn(
                              "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                              u.phoneVerified
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500",
                            )}
                          >
                            {u.phoneVerified ? "Đã OTP" : "Chưa OTP"}
                          </span>
                        )}
                        {u.currentLevel && (
                          <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                            Trình độ: {u.currentLevel}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", act.badgeCls)}>
                        <span className={cn("h-2 w-2 rounded-full", act.dotCls)} aria-hidden="true" />
                        {act.label}
                      </span>
                      <div className="mt-1.5 text-xs text-slate-500">
                        Truy cập: <span className="font-mono text-slate-700">{fmtTime(u.lastActiveAt)}</span>
                      </div>
                      <div className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-accent-700 tabular-nums">
                        <Flame className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" />
                        Chuỗi {u.streakDays} ngày{u.dailySprintDoneToday ? " · Sprint xong" : ""}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-800">{u.progressStage}</span>
                        <span className="font-mono font-extrabold text-brand-700 tabular-nums">
                          {u.progressPercent}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-brand-600 transition-[width] duration-300"
                          style={{ width: `${u.progressPercent}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-600 tabular-nums">
                        <span>{u.completedExamsCount} đề xong</span>
                        <span>
                          {u.flashcardsMastered}/{u.flashcardsTotal} thẻ SRS
                        </span>
                        <span>
                          {u.mistakesMastered}/{u.mistakesTotal} lỗi đã sửa
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      {u.quickTestScore !== null ? (
                        <div>
                          <div className="font-mono text-base font-extrabold text-brand-700 tabular-nums">
                            {u.quickTestScore} <span className="text-xs font-normal text-slate-400">/ 990</span>
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-600 tabular-nums">
                            L {u.quickTestListen ?? "—"} · R {u.quickTestRead ?? "—"}
                          </div>
                          <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                            {u.quickTestBand}
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Chưa làm Test nhanh</span>
                      )}
                      {u.targetScore && (
                        <div className="mt-1 font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                          Mục tiêu: {u.targetScore}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {u.role !== "ADMIN" && (
                          <button
                            type="button"
                            disabled={tierMut.isPending}
                            onClick={() =>
                              tierMut.mutate({
                                userId: u.userId,
                                tier: u.tier === "PRO" ? "FREE" : "PRO",
                              })
                            }
                            className={cn(
                              "cursor-pointer rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                              u.tier === "PRO"
                                ? "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                                : "border-accent-200 bg-accent-50 text-accent-700 hover:bg-accent-100",
                            )}
                          >
                            {u.tier === "PRO" ? "Hạ FREE" : "Nâng PRO"}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailUser(u)}
                          className="btn-secondary px-2.5 py-1.5 text-xs"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Chi tiết
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(detailUser)}
        onClose={() => setDetailUser(null)}
        title={detailUser ? `Hồ sơ học viên: ${detailUser.fullName}` : "Chi tiết học viên"}
        wide
      >
        {detailUser && (
          <div className="space-y-4 text-sm">
            <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
              <div>
                <div className="text-xs font-semibold uppercase text-slate-400">Email</div>
                <div className="mt-0.5 font-semibold text-slate-900">{detailUser.email}</div>
              </div>
              <div>
                <div className="text-xs font-semibold uppercase text-slate-400">Số điện thoại</div>
                <div className="mt-0.5 font-mono font-semibold text-slate-900">
                  {detailUser.phoneLocal || "Chưa cung cấp"}{" "}
                  {detailUser.phoneVerified ? "(Đã xác thực OTP)" : ""}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold uppercase text-slate-400">Nguồn đăng nhập</div>
                <div className="mt-0.5 font-semibold text-slate-900">
                  {detailUser.authProvider === "GOOGLE" ? "Google OAuth" : "Tài khoản ToeicPulse"} ·{" "}
                  {detailUser.tier}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold uppercase text-slate-400">Trình độ &amp; Ngày tham gia</div>
                <div className="mt-0.5 font-semibold text-slate-900">
                  {detailUser.currentLevel || "Chưa khai báo"} · {fmtDate(detailUser.createdAt)}
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-brand-800">
                  <Gauge className="h-4 w-4" aria-hidden="true" /> Điểm Test nhanh
                </div>
                <div className="mt-1 font-mono text-2xl font-extrabold text-brand-700 tabular-nums">
                  {detailUser.quickTestScore ?? "—"}
                </div>
                <div className="text-xs text-slate-600">{detailUser.quickTestBand || "Chưa làm bài"}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Award className="h-4 w-4 text-accent-600" aria-hidden="true" /> Đề thi gần nhất
                </div>
                <div className="mt-1 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
                  {detailUser.latestExamScore ?? "—"}
                </div>
                <div className="text-xs text-slate-600">
                  Đã nộp {detailUser.completedExamsCount} đề · Mục tiêu {detailUser.targetScore ?? 650}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <BookOpen className="h-4 w-4 text-brand-600" aria-hidden="true" /> Flashcard &amp; Lỗi sai
                </div>
                <div className="mt-1 font-mono text-lg font-extrabold text-slate-900 tabular-nums">
                  {detailUser.flashcardsMastered}/{detailUser.flashcardsTotal} thẻ
                </div>
                <div className="text-xs text-slate-600">
                  Đã khắc phục {detailUser.mistakesMastered}/{detailUser.mistakesTotal} lỗi
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                <UserCheck className="h-4 w-4 text-brand-600" aria-hidden="true" />
                Giai đoạn: {detailUser.progressStage} ({detailUser.progressPercent}%)
              </span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Sparkles className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" />
                Hoạt động cuối: {fmtTime(detailUser.lastActiveAt)}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
