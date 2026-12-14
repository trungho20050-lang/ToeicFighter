"use client";
import Link from "next/link";
import {
  Brain, Gauge, Target, ArrowRight, Sparkles, CheckCircle2,
  Layers, SplitSquareHorizontal, ShieldCheck, BookOpen, MessageSquareText,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { BrandLogo } from "@/components/BrandLogo";

const PILLARS = [
  {
    icon: Brain,
    tag: "AI Mistake Analyzer",
    title: "Bắt đúng loại bẫy khiến bạn mất điểm lặp lại",
    text: "Không chỉ hiện đáp án đúng — AI phân loại chính xác bẫy đồng âm, từ loại, paraphrase kèm từ khóa bằng chứng và mẹo né bẫy.",
    accent: "bg-rose-50 text-rose-600",
  },
  {
    icon: SplitSquareHorizontal,
    tag: "Chuẩn phòng thi máy",
    title: "Split-Screen Part 6–7, Highlight & Pace Tracker",
    text: "Giao diện chia đôi màn hình, bút highlight 3 màu, gạch bỏ đáp án nhiễu, phím tắt A/B/C/D và tự động lưu bài kể cả khi rớt mạng.",
    accent: "bg-brand-50 text-brand-700",
  },
  {
    icon: BookOpen,
    tag: "600 Từ vựng trọng tâm",
    title: "15 chủ đề cốt lõi cho Ngữ pháp & Bài nghe TOEIC",
    text: "Hệ thống 600 từ vựng thiết yếu kèm phiên âm IPA, ví dụ song ngữ, ghi chú bẫy Part 1–7, phát âm US/UK và đẩy thẳng vào Flashcard SM-2.",
    accent: "bg-teal-50 text-teal-700",
  },
  {
    icon: MessageSquareText,
    tag: "Trợ lý AI TOEIC",
    title: "Hỏi đáp đáp án & từ vựng chuyên biệt TOEIC 24/7",
    text: "Chatbot AI tập trung giải thích cấu trúc ngữ pháp, bẫy Part 1–7 và từ vựng ngay khi chữa bài — giữ luồng học tập trung tuyệt đối.",
    accent: "bg-accent-50 text-accent-600",
  },
];

export default function Landing() {
  const token = useAuthStore((s) => s.accessToken);

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="inline-flex items-center rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <BrandLogo variant="full" theme="light" size="md" />
          </Link>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link href="/vocabulary" className="btn-ghost text-slate-700">600 Từ vựng</Link>
            <Link href="/quick-test" className="btn-ghost text-brand-700">Test nhanh</Link>
            {token ? (
              <Link href="/dashboard" className="btn-primary">Vào Dashboard</Link>
            ) : (
              <>
                <Link href="/login" className="btn-ghost">Đăng nhập</Link>
                <Link href="/register" className="btn-primary">Bắt đầu miễn phí</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-brand-100/80 bg-gradient-to-b from-brand-50/90 via-white to-[var(--color-canvas)]">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
            <div className="space-y-6 lg:col-span-7">
              <span className="badge border border-brand-200 bg-white text-brand-700 shadow-xs">
                <Sparkles className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" />
                Triết lý Weakness-First · Chuẩn thi máy 990
              </span>

              <h1 className="text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.35rem]">
                Xóa đúng <span className="text-brand-600">điểm mù</span> —<br />
                tăng điểm TOEIC nhanh trong{" "}
                <span className="text-accent-600">15 phút</span> mỗi ngày
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Đánh giá năng lực 7 Part trong 15 phút, luyện phòng thi chia đôi màn hình Split-Screen, học trọn bộ 600 từ vựng TOEIC thiết yếu và dùng AI phân tích chính xác từng dạng bẫy sai.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link href="/quick-test" className="btn-accent px-6 py-3.5 text-base">
                  Làm Test nhanh trình độ <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>
                <Link href="/vocabulary" className="btn-secondary px-6 py-3.5 text-base">
                  Học 600 Từ vựng TOEIC
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-slate-500">
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" /> Chấm điểm chuẩn thang 990</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" /> 600 từ vựng chia 15 chủ đề</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" /> Autosave chống rớt mạng</span>
              </div>
            </div>

            {/* Product Preview Bento Card */}
            <div className="lg:col-span-5">
              <div className="card space-y-4 border-brand-200/80 bg-white/95 p-6 shadow-card-hover">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Hệ thống chẩn đoán</div>
                    <div className="text-base font-bold text-slate-900">Bản đồ năng lực 7 Part</div>
                  </div>
                  <span className="badge bg-brand-50 font-mono text-brand-700">Thang 990</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-brand-50/70 p-3.5">
                    <div className="text-xs font-semibold text-brand-800">Test nhanh 7 Part</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-brand-700">14 câu</div>
                    <div className="mt-0.5 text-xs text-slate-600">Ước lượng band điểm</div>
                  </div>
                  <div className="rounded-xl bg-accent-50/80 p-3.5">
                    <div className="text-xs font-semibold text-accent-700">Kho từ trọng tâm</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-accent-600">600 từ</div>
                    <div className="mt-0.5 text-xs text-slate-600">Ngữ pháp &amp; Bài nghe</div>
                  </div>
                </div>

                <div className="rounded-xl border border-rose-200/80 bg-rose-50/60 p-3.5 text-xs">
                  <div className="mb-1 flex items-center gap-1.5 font-bold text-rose-700">
                    <Brain className="h-4 w-4" aria-hidden="true" /> Ví dụ phân tích bẫy Part 5
                  </div>
                  <p className="leading-relaxed text-slate-700">
                    <b>Bẫy giới từ (PREPOSITION):</b> Dùng <code className="rounded bg-white px-1 font-mono">by + mốc thời gian</code> cho hạn chót hoàn thành thay vì <code className="rounded bg-white px-1 font-mono">until</code>.
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Target className="h-4 w-4 text-brand-400" aria-hidden="true" /> Daily Sprint &amp; Flashcard SM-2
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-brand-300">
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" /> 15 phút/ngày
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bento Feature Pillars */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-10 max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600">Công cụ luyện thi cốt lõi</span>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Mọi công cụ cần thiết để biến lỗi sai thành điểm số thật
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {PILLARS.map((p) => (
              <div key={p.title} className="card flex flex-col justify-between gap-4 hover:shadow-card-hover">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${p.accent}`}>
                      <p.icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="badge bg-slate-100 text-slate-600">{p.tag}</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{p.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">{p.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-gradient-to-r from-brand-800 via-brand-700 to-brand-600 p-8 text-center text-white shadow-lg sm:flex-row sm:p-10 sm:text-left">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-200">
                <Gauge className="h-4 w-4" aria-hidden="true" /> Bắt đầu ngay hôm nay
              </div>
              <h2 className="text-2xl font-extrabold sm:text-3xl">Làm bài Test nhanh 15 phút để vẽ bản đồ điểm yếu</h2>
              <p className="max-w-xl text-sm text-brand-100">
                Miễn phí cho bộ đề tiêu chuẩn và 600 từ vựng nền tảng. Đăng nhập Google để nhận lộ trình cá nhân hóa.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <Link href="/quick-test" className="btn-accent px-6 py-3 text-sm">
                Bắt đầu Test nhanh <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/register" className="btn bg-white px-6 py-3 text-sm text-brand-800 hover:bg-brand-50">
                Đăng ký miễn phí
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo variant="full" theme="light" size="sm" />
            <span className="text-slate-400">·</span>
            <span className="font-medium text-slate-600">Nền tảng luyện thi TOEIC Weakness-First</span>
          </div>
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden="true" /> Kho đề gốc &amp; bảo mật phiên đăng nhập</span>
        </div>
      </footer>
    </div>
  );
}
