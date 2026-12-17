"use client";
import Link from "next/link";
import { MessageSquareText, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuthStore } from "@/stores/authStore";
import { useChatStore } from "@/stores/chatStore";

const EXAM_LINKS = [
  { href: "/quick-test", label: "Test nhanh trình độ" },
  { href: "/exams", label: "Kho đề thi 7 Part" },
  { href: "/placement", label: "Placement thích ứng 15p" },
  { href: "/daily-sprint", label: "Daily Sprint mỗi ngày" },
];

const STUDY_LINKS = [
  { href: "/vocabulary", label: "600 Từ vựng cơ bản" },
  { href: "/flashcards", label: "Flashcard SRS SM-2" },
  { href: "/mistakes", label: "Sổ tay lỗi sai AI" },
  { href: "/analytics", label: "Phân tích & Pace Tracker" },
  { href: "/pricing", label: "Gói học PRO" },
  { href: "/minigames", label: "Minigame giải trí" },
];

export function SiteFooter({ variant = "full" }: { variant?: "full" | "compact" }) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const setOpenChat = useChatStore((s) => s.setOpen);

  if (variant === "compact") {
    return (
      <footer className="border-t border-slate-200/80 bg-white/75 px-4 py-4 pb-20 text-xs text-slate-500 sm:px-6 sm:pb-4 lg:px-8 lg:pr-44">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandLogo variant="full" theme="light" size="sm" />
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>Nền tảng luyện thi TOEIC Weakness-First</span>
          </div>

          <nav aria-label="Liên kết nhanh cuối trang" className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <Link href="/vocabulary" className="font-medium text-slate-600 transition-colors hover:text-brand-700">
              600 Từ vựng
            </Link>
            <Link href="/exams" className="font-medium text-slate-600 transition-colors hover:text-brand-700">
              Kho đề thi
            </Link>
            <Link href="/quick-test" className="font-medium text-slate-600 transition-colors hover:text-brand-700">
              Test nhanh
            </Link>
            <Link href="/pricing" className="font-semibold text-accent-600 transition-colors hover:text-accent-700">
              Gói PRO
            </Link>
            <Link href="/minigames" className="font-medium text-slate-600 transition-colors hover:text-brand-700">
              Minigame
            </Link>
            <button
              type="button"
              onClick={() => setOpenChat(true)}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-brand-700 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 rounded"
            >
              <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" /> Trợ lý AI TOEIC
            </button>
          </nav>
        </div>
      </footer>
    );
  }

  return (
    <footer className="border-t border-slate-200 bg-white text-slate-600">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="space-y-4 lg:col-span-4">
            <Link
              href="/"
              className="inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <BrandLogo variant="full" theme="light" size="md" />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-slate-600">
              Luyện thi TOEIC cá nhân hóa theo điểm mù: phòng thi Split-Screen chuẩn máy tính, 600 từ vựng trọng tâm và AI phân tích bẫy Part 1–7.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
              Google OAuth 2.0 &amp; bảo mật phiên JWT
            </div>
          </div>

          {/* Exam Column */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900">
              Luyện thi TOEIC
            </h3>
            <ul className="space-y-2.5 text-sm">
              {EXAM_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="inline-block rounded text-slate-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Study Column */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900">
              Từ vựng &amp; Củng cố
            </h3>
            <ul className="space-y-2.5 text-sm">
              {STUDY_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="inline-block rounded text-slate-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Account & Support Column */}
          <div className="space-y-3 lg:col-span-2">
            <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-900">
              Tài khoản &amp; Hỗ trợ
            </h3>
            <ul className="space-y-2.5 text-sm">
              {accessToken ? (
                <li>
                  <Link
                    href="/dashboard"
                    className="inline-block rounded font-semibold text-brand-700 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  >
                    Bảng điều khiển
                  </Link>
                </li>
              ) : (
                <>
                  <li>
                    <Link
                      href="/login"
                      className="inline-block rounded text-slate-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      Đăng nhập
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/register"
                      className="inline-block rounded text-slate-600 transition-colors hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                    >
                      Đăng ký miễn phí
                    </Link>
                  </li>
                </>
              )}
              <li>
                <button
                  type="button"
                  onClick={() => setOpenChat(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded font-semibold text-brand-700 transition-colors hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                  Hỏi Trợ lý AI TOEIC
                </button>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar with clear spacing for floating AI chat button */}
      <div className="border-t border-slate-100 bg-slate-50/70">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 pb-20 text-xs text-slate-500 sm:px-6 sm:pb-4 lg:px-8 lg:pr-44">
          <span>
            © 2026 <strong className="text-slate-700" translate="no">ToeicPulse</strong> · Nền tảng luyện thi TOEIC Weakness-First
          </span>
          <span>Thang điểm chuẩn 990 · Lưu tiến độ tự động</span>
        </div>
      </div>
    </footer>
  );
}
