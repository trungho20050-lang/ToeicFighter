"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity, Brain, Gauge, Target, Loader2, ArrowRight, Sparkles, CheckCircle2,
  Layers, SplitSquareHorizontal, ShieldCheck, Quote, ChevronLeft, ChevronRight,
} from "lucide-react";
import { loginWith } from "@/lib/api";
import { errMsg } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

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
    icon: Layers,
    tag: "Weakness-First SRS",
    title: "Daily Sprint 15 phút & Flashcard SM-2 ngữ cảnh",
    text: "Bôi đen từ mới ngay trên bài đọc để lưu kèm audio gốc. Hệ thống gom lỗi cũ + thẻ đến hạn thành gói luyện 15 phút mỗi ngày.",
    accent: "bg-accent-50 text-accent-600",
  },
];

const TESTIMONIALS = [
  {
    quote: "Trước đây mình cứ sai lặp lại Part 5 và thiếu giờ ở Part 7. Nhờ Pace Tracker cảnh báo >30s/câu và AI chỉ rõ bẫy từ loại, điểm thi thử tăng từ 545 lên 720 sau 5 tuần.",
    name: "Nguyễn Minh Khôi",
    role: "Sinh viên năm 4 · ĐH Bách Khoa",
    gain: "+175 điểm",
  },
  {
    quote: "Đi làm bận rộn nên mình chỉ học Daily Sprint 15 phút buổi trưa. Sổ lỗi sai tự động đẩy lại đúng mấy câu hay nhầm sau 3 ngày, nhớ lâu hơn hẳn việc làm đề tràn lan.",
    name: "Trần Thảo Vy",
    role: "Chuyên viên Marketing · TP.HCM",
    gain: "610 → 785",
  },
  {
    quote: "Tính năng bôi đen lưu Flashcard trực tiếp trong transcript kèm câu ví dụ rất tiện. Phòng thi Split-Screen gần như giống hệt trải nghiệm thi máy IIG.",
    name: "Lê Hoàng Nam",
    role: "Kỹ sư Phần mềm · Hà Nội",
    gain: "840 TOEIC",
  },
];

export default function Landing() {
  const router = useRouter();
  const token = useAuthStore((s) => s.accessToken);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [tIdx, setTIdx] = useState(0);

  const demo = async () => {
    setLoading(true);
    setErr("");
    try {
      await loginWith("/auth/login", { email: "demo@toeicpulse.vn", password: "ToeicPulse123!" });
      router.push("/dashboard");
    } catch (e) {
      setErr(errMsg(e));
      setLoading(false);
    }
  };

  const t = TESTIMONIALS[tIdx];

  return (
    <div className="min-h-screen bg-[var(--color-canvas)] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Activity className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>Toeic<span className="text-brand-600">Pulse</span></span>
          </Link>
          <div className="flex items-center gap-2">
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
                Đánh giá năng lực 7 Part trong 15 phút, luyện phòng thi chia đôi màn hình Split-Screen và dùng AI phân loại chính xác từng dạng bẫy sai để biến lỗi sai thành thẻ học SRS.
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <button onClick={demo} disabled={loading} className="btn-accent px-6 py-3.5 text-base">
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ArrowRight className="h-5 w-5" aria-hidden="true" />}
                  Dùng thử ngay (Tài khoản Demo)
                </button>
                <Link href="/register" className="btn-secondary px-6 py-3.5 text-base">
                  Tạo lộ trình cá nhân miễn phí
                </Link>
              </div>
              {err && <p role="alert" className="text-sm font-medium text-rose-600">{err}</p>}

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-slate-500">
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" /> Chấm điểm chuẩn thang 990</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" /> Cache lời giải AI &lt; 50ms</span>
                <span className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" /> Autosave chống rớt mạng</span>
              </div>
            </div>

            {/* Interactive Product Preview Bento Card */}
            <div className="lg:col-span-5">
              <div className="card space-y-4 border-brand-200/80 bg-white/95 p-6 shadow-card-hover">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">Báo cáo chẩn đoán</div>
                    <div className="text-base font-bold text-slate-900">Bản đồ năng lực 7 Part</div>
                  </div>
                  <span className="badge bg-brand-50 font-mono text-brand-700">Mục tiêu 750+</span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-brand-50/70 p-3.5">
                    <div className="text-xs font-semibold text-brand-800">Dự đoán hiện tại</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-brand-700">685</div>
                    <div className="mt-0.5 text-xs text-slate-600">L: 355 · R: 330</div>
                  </div>
                  <div className="rounded-xl bg-accent-50/80 p-3.5">
                    <div className="text-xs font-semibold text-accent-700">Cảnh báo Pace</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-accent-600">38s</div>
                    <div className="mt-0.5 text-xs text-slate-600">Part 5 vượt chuẩn 30s</div>
                  </div>
                </div>

                <div className="rounded-xl border border-rose-200/80 bg-rose-50/60 p-3.5 text-xs">
                  <div className="mb-1 flex items-center gap-1.5 font-bold text-rose-700">
                    <Brain className="h-4 w-4" aria-hidden="true" /> AI Mistake Analyzer · Cache Hit 12ms
                  </div>
                  <p className="leading-relaxed text-slate-700">
                    <b>Bẫy giới từ (PREPOSITION):</b> Dùng <code className="rounded bg-white px-1 font-mono">by + mốc thời gian</code> cho hạn chót hoàn thành thay vì <code className="rounded bg-white px-1 font-mono">until</code>.
                  </p>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-900 px-4 py-3 text-white">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <Target className="h-4 w-4 text-brand-400" aria-hidden="true" /> Daily Sprint hôm nay
                  </div>
                  <span className="font-mono text-xs font-bold text-brand-300">15 phút · 3 bước</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bento Feature Pillars */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="mb-10 max-w-2xl space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-brand-600">3 trụ cột khác biệt</span>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Mọi công cụ cần thiết để biến lỗi sai thành điểm số thật
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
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

        {/* Accessible Testimonials Section */}
        <section aria-label="Cảm nhận học viên" className="border-y border-slate-200/80 bg-white py-14">
          <div className="mx-auto max-w-4xl px-4 sm:px-6">
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-widest text-brand-600">Hiệu quả thực tế</span>
                <h2 className="mt-1 text-2xl font-extrabold text-slate-900">Học viên nói gì về ToeicPulse</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setTIdx((i) => (i - 1 + TESTIMONIALS.length) % TESTIMONIALS.length)}
                  aria-label="Cảm nhận trước"
                  className="btn-secondary p-2"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="font-mono text-xs font-semibold tabular-nums text-slate-500">
                  {tIdx + 1}/{TESTIMONIALS.length}
                </span>
                <button
                  onClick={() => setTIdx((i) => (i + 1) % TESTIMONIALS.length)}
                  aria-label="Cảm nhận tiếp theo"
                  className="btn-secondary p-2"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[var(--color-canvas)] p-6 sm:p-8">
              <Quote className="mb-3 h-7 w-7 text-brand-400" aria-hidden="true" />
              <p className="text-base italic leading-relaxed text-slate-700 sm:text-lg">“{t.quote}”</p>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-4">
                <div>
                  <div className="font-bold text-slate-900">{t.name}</div>
                  <div className="text-xs text-slate-500">{t.role}</div>
                </div>
                <span className="badge bg-brand-100 font-mono text-brand-800">{t.gain}</span>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-gradient-to-r from-brand-800 via-brand-700 to-brand-600 p-8 text-center text-white shadow-lg sm:flex-row sm:p-10 sm:text-left">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-200">
                <Gauge className="h-4 w-4" aria-hidden="true" /> Bắt đầu ngay hôm nay
              </div>
              <h2 className="text-2xl font-extrabold sm:text-3xl">Làm bài Placement 15 phút để vẽ bản đồ điểm yếu</h2>
              <p className="max-w-xl text-sm text-brand-100">
                Hoàn toàn miễn phí cho bộ đề tiêu chuẩn. Trải nghiệm ngay tài khoản Demo với dữ liệu đầy đủ hoặc tạo tài khoản mới.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-3">
              <button onClick={demo} disabled={loading} className="btn-accent px-6 py-3 text-sm">
                Dùng thử Demo <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <Link href="/register" className="btn bg-white text-brand-800 hover:bg-brand-50 px-6 py-3 text-sm">
                Đăng ký miễn phí
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span className="font-semibold text-slate-700">© ToeicPulse · Nền tảng luyện thi TOEIC Weakness-First</span>
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-brand-600" aria-hidden="true" /> Kho đề gốc an toàn bản quyền</span>
        </div>
      </footer>
    </div>
  );
}
