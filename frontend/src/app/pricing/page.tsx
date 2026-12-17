"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Crown,
  Sparkles,
  Zap,
  ShieldCheck,
  BookOpen,
  MessageSquareText,
  Layers,
  Library,
  ArrowRight,
  Lock,
} from "lucide-react";
import { Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { PRO_LIMITS, isUserPro } from "@/lib/proLimits";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";
import type { UserUsageSummary } from "@/types/toeic";

interface ComparisonRow {
  feature: string;
  freeValue: string;
  proValue: string;
  highlight?: boolean;
}

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: "Trợ lý AI TOEIC 24/7",
    freeValue: `${PRO_LIMITS.FREE_AI_CHAT_PER_DAY} câu hỏi / ngày`,
    proValue: "Không giới hạn câu hỏi",
    highlight: true,
  },
  {
    feature: "AI phân tích bẫy & câu làm sai chi tiết",
    freeValue: `${PRO_LIMITS.FREE_AI_EXPLAIN_PER_DAY} lượt phân tích / ngày`,
    proValue: "Không giới hạn lượt phân tích",
    highlight: true,
  },
  {
    feature: "Kho đề thi TOEIC 7 Part",
    freeValue: "Đề Mini & Practice cơ bản",
    proValue: "Mở khóa toàn bộ đề FULL 200 câu & đề PRO",
    highlight: true,
  },
  {
    feature: "Flashcard (Thuật toán SM-2)",
    freeValue: `Tối đa ${PRO_LIMITS.FREE_FLASHCARDS_MAX} thẻ lưu trữ`,
    proValue: "Không giới hạn số lượng thẻ",
    highlight: true,
  },
  {
    feature: "Từ Vựng (600 từ TOEIC thiết yếu)",
    freeValue: "Đầy đủ 15 chủ đề + phát âm",
    proValue: "Đầy đủ 15 chủ đề + phát âm",
  },
  {
    feature: "ĐGNL (Đánh giá năng lực) & Placement 15p",
    freeValue: "Miễn phí",
    proValue: "Miễn phí",
  },
  {
    feature: "Daily Sprint 15 phút & Streak giờ VN",
    freeValue: "Có sẵn",
    proValue: "Có sẵn + ưu tiên lộ trình yếu điểm",
  },
];

function UsageMeter({
  label,
  icon: Icon,
  used,
  limit,
  unit,
}: {
  label: string;
  icon: typeof MessageSquareText;
  used: number;
  limit: number | null;
  unit: string;
}) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 100;
  const exhausted = limit !== null && used >= limit;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-800">
          <Icon className="h-4 w-4 text-brand-600" aria-hidden="true" />
          {label}
        </span>
        <span
          className={cn(
            "font-mono text-xs font-bold tabular-nums",
            exhausted ? "text-rose-600" : limit === null ? "text-accent-600" : "text-slate-700",
          )}
        >
          {limit === null ? `${used} ${unit} · Không giới hạn` : `${used} / ${limit} ${unit}`}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300",
            limit === null
              ? "bg-gradient-to-r from-brand-500 to-accent-500"
              : exhausted
                ? "bg-rose-500"
                : "bg-brand-600",
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function PricingPage() {
  const { user, accessToken } = useAuthStore();
  const pro = isUserPro(user);

  const usageQ = useQuery({
    queryKey: ["my-usage"],
    queryFn: () => api.get<UserUsageSummary>("/users/me/usage"),
    enabled: Boolean(accessToken),
    staleTime: 15_000,
  });

  const usage = usageQ.data;
  const effectivePro = usage?.isPro ?? pro;

  return (
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-brand-200 bg-gradient-to-br from-brand-900 via-brand-800 to-slate-900 px-6 py-8 text-white shadow-lg sm:px-10 sm:py-10">
          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-bold text-amber-200">
                <Crown className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                Nâng cấp ToeicPulse PRO
              </div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                Mở khóa toàn bộ Kho đề thi FULL &amp; Trợ lý AI không giới hạn
              </h1>
              <p className="text-sm leading-relaxed text-brand-100">
                Tài khoản <strong className="text-white">FREE</strong> đã đủ để làm Test nhanh, học 600 Từ vựng và
                trải nghiệm AI mỗi ngày. Lên <strong className="text-amber-200">PRO</strong> để bứt tốc điểm số
                không rào cản giới hạn lượt.
              </p>
            </div>

            <div className="shrink-0 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm sm:min-w-[240px]">
              <div className="text-xs font-semibold uppercase tracking-wider text-brand-200">Gói hiện tại của bạn</div>
              {accessToken && user ? (
                <div className="mt-2 space-y-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "badge text-xs font-extrabold",
                        effectivePro ? "bg-accent-500 text-white" : "bg-white text-slate-800",
                      )}
                    >
                      {user.role === "ADMIN" ? "ADMIN · PRO" : effectivePro ? "PRO" : "FREE"}
                    </span>
                    <span className="truncate text-sm font-bold text-white">{user.fullName}</span>
                  </div>
                  <div className="truncate text-xs text-brand-200">{user.email}</div>
                </div>
              ) : (
                <div className="mt-2 space-y-2">
                  <div className="text-sm font-bold text-white">Chưa đăng nhập</div>
                  <Link href="/login" className="btn-accent inline-flex w-full justify-center py-2 text-xs">
                    Đăng nhập ngay
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Live Usage Meters */}
        {accessToken && (
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900">Hạn mức sử dụng hôm nay</h2>
              {usage?.usageDate && (
                <span className="text-xs font-medium text-slate-500">Ngày tính theo giờ VN: {usage.usageDate}</span>
              )}
            </div>
            {usageQ.isLoading ? (
              <Spinner />
            ) : usage ? (
              <div className="grid gap-3 md:grid-cols-3">
                <UsageMeter
                  label="Hỏi AI TOEIC"
                  icon={MessageSquareText}
                  used={usage.aiChat.used}
                  limit={usage.aiChat.limit}
                  unit="lượt"
                />
                <UsageMeter
                  label="AI giải thích bẫy"
                  icon={Sparkles}
                  used={usage.aiExplain.used}
                  limit={usage.aiExplain.limit}
                  unit="lượt"
                />
                <UsageMeter
                  label="Kho Flashcard SRS"
                  icon={Layers}
                  used={usage.flashcards.used}
                  limit={usage.flashcards.limit}
                  unit="thẻ"
                />
              </div>
            ) : null}
          </section>
        )}

        {/* Side-by-side Tier Cards */}
        <section className="grid gap-6 md:grid-cols-2">
          {/* FREE Card */}
          <div className="card flex flex-col justify-between border-slate-200 p-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="badge bg-slate-100 text-slate-700">Gói Miễn Phí</span>
                {!effectivePro && accessToken && (
                  <span className="text-xs font-bold text-brand-700">Đang sử dụng</span>
                )}
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900">FREE</h2>
                <div className="mt-1 flex items-baseline gap-1">
                  <span className="font-mono text-3xl font-extrabold text-slate-900">0đ</span>
                  <span className="text-sm text-slate-500">/ mãi mãi</span>
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  Phù hợp để đánh giá trình độ, ôn 600 Từ vựng cốt lõi và làm quen với AI TOEIC mỗi ngày.
                </p>
              </div>
              <ul className="space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Test nhanh 7 Part, Placement 15p &amp; 600 Từ vựng TOEIC</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Đề thi Mini &amp; chế độ Luyện từng Part</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>Giới hạn {PRO_LIMITS.FREE_AI_CHAT_PER_DAY} câu hỏi AI Chat / ngày</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>Giới hạn {PRO_LIMITS.FREE_AI_EXPLAIN_PER_DAY} lượt AI giải thích bẫy / ngày</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <span>Tối đa {PRO_LIMITS.FREE_FLASHCARDS_MAX} thẻ Flashcard SM-2</span>
                </li>
                <li className="flex items-start gap-2.5 text-slate-400">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Khóa các bộ đề FULL 200 câu &amp; đề PRO chuyên sâu</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 pt-2">
              {accessToken ? (
                <Link href="/exams" className="btn-secondary w-full justify-center">
                  Luyện đề miễn phí
                </Link>
              ) : (
                <Link href="/register" className="btn-secondary w-full justify-center">
                  Tạo tài khoản FREE
                </Link>
              )}
            </div>
          </div>

          {/* PRO Card */}
          <div className="card relative flex flex-col justify-between border-2 border-accent-500 bg-gradient-to-b from-amber-50/50 to-white p-6 shadow-md">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="badge bg-accent-500 text-white">
                  <Crown className="mr-1 h-3 w-3" aria-hidden="true" /> Khuyên dùng
                </span>
                {effectivePro && (
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Đã mở khóa PRO
                  </span>
                )}
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900">PRO Toàn Diện</h2>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono text-3xl font-extrabold text-accent-600">Mở khóa VIP</span>
                </div>
                <p className="mt-2 text-sm text-slate-600">
                  Luyện thi cường độ cao chuẩn phòng thi thật với toàn bộ đề FULL 200 câu và AI đồng hành không giới hạn.
                </p>
              </div>
              <ul className="space-y-2.5 border-t border-amber-100 pt-4 text-sm text-slate-800">
                <li className="flex items-start gap-2.5 font-semibold">
                  <Zap className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden="true" />
                  <span>Hỏi đáp Trợ lý AI TOEIC không giới hạn số lượt mỗi ngày</span>
                </li>
                <li className="flex items-start gap-2.5 font-semibold">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden="true" />
                  <span>AI phân tích bẫy chi tiết không giới hạn cho mọi câu sai</span>
                </li>
                <li className="flex items-start gap-2.5 font-semibold">
                  <Library className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden="true" />
                  <span>Mở khóa toàn bộ đề FULL Test 200 câu &amp; kho đề gắn nhãn PRO</span>
                </li>
                <li className="flex items-start gap-2.5 font-semibold">
                  <Layers className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden="true" />
                  <span>Lưu trữ Flashcard SRS SM-2 không giới hạn số thẻ</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Toàn bộ quyền lợi của gói FREE + đồng bộ tiến độ đám mây</span>
                </li>
              </ul>
            </div>

            <div className="mt-6 space-y-3 rounded-xl border border-amber-200 bg-white p-4">
              {effectivePro ? (
                <div className="space-y-2 text-center">
                  <div className="text-sm font-bold text-emerald-700">Tài khoản của bạn đang ở gói PRO!</div>
                  <Link href="/exams" className="btn-primary w-full justify-center">
                    Vào Kho đề thi PRO <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <div className="space-y-2 text-xs leading-relaxed text-slate-700">
                  <div className="font-bold text-slate-900">Cách kích hoạt gói PRO nhanh chóng:</div>
                  {user ? (
                    <>
                      <p>
                        Gửi email tài khoản{" "}
                        <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-brand-700">
                          {user.email}
                        </code>{" "}
                        {user.phoneNumber ? (
                          <>
                            hoặc SĐT{" "}
                            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono font-bold text-slate-900">
                              {user.phoneNumber}
                            </code>{" "}
                          </>
                        ) : null}
                        cho quản trị viên ToeicPulse để được bật nâng cấp <strong className="text-accent-600">PRO</strong>{" "}
                        tức thì trên hệ thống.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Link href="/quick-test" className="btn-accent flex-1 justify-center py-2 text-xs">
                          Để lại SĐT tư vấn lộ trình
                        </Link>
                        {user.role === "ADMIN" && (
                          <Link href="/admin/users" className="btn-secondary py-2 text-xs">
                            Mở Quản lý Users
                          </Link>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <p>Đăng nhập hoặc tạo tài khoản trước để liên kết quyền lợi PRO vào hồ sơ học tập của bạn.</p>
                      <Link href="/login" className="btn-accent w-full justify-center py-2 text-xs">
                        Đăng nhập để nâng cấp PRO <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Detailed Comparison Table */}
        <section className="card overflow-hidden p-0">
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-3.5">
            <h2 className="font-display text-base font-bold text-slate-900">Bảng so sánh chi tiết FREE vs PRO</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-white text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Tính năng</th>
                  <th className="px-5 py-3">FREE</th>
                  <th className="px-5 py-3 text-accent-700">PRO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className={row.highlight ? "bg-amber-50/20" : undefined}>
                    <td className="px-5 py-3 font-semibold text-slate-800">{row.feature}</td>
                    <td className="px-5 py-3 text-slate-600">{row.freeValue}</td>
                    <td className="px-5 py-3 font-bold text-accent-700">{row.proValue}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
  );
}
