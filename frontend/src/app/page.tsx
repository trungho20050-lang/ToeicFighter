"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Activity, Brain, Gauge, Target, Loader2, ArrowRight, Sparkles } from "lucide-react";
import { loginWith } from "@/lib/api";
import { errMsg } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

const PILLARS = [
  { icon: Brain, title: "AI giải thích bẫy", text: "Mỗi câu sai được phân loại đúng loại bẫy (đồng âm, paraphrase, từ loại…) kèm từ khóa bằng chứng và mẹo làm bài." },
  { icon: Target, title: "Lộ trình cá nhân hóa", text: "Placement 15 phút thích ứng, radar 7 Part và lộ trình 30 ngày bám sát điểm mục tiêu và ngày thi." },
  { icon: Gauge, title: "Pace & SRS", text: "Theo dõi tốc độ từng Part, sổ lỗi sai lặp lại ngắt quãng và flashcard SM-2 để nhớ lâu." },
];

export default function Landing() {
  const router = useRouter();
  const token = useAuthStore((s) => s.accessToken);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const demo = async () => {
    setLoading(true); setErr("");
    try {
      await loginWith("/auth/login", { email: "demo@toeicpulse.vn", password: "ToeicPulse123!" });
      router.push("/dashboard");
    } catch (e) { setErr(errMsg(e)); setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50 via-white to-teal-50">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5">
        <div className="flex items-center gap-2 text-xl font-extrabold text-brand-700"><Activity className="h-6 w-6 text-teal-500" /> ToeicPulse</div>
        <div className="flex items-center gap-2">
          {token ? <Link href="/dashboard" className="btn-primary">Vào Dashboard</Link> : (
            <>
              <Link href="/login" className="btn-ghost">Đăng nhập</Link>
              <Link href="/register" className="btn-primary">Đăng ký</Link>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:py-24">
        <span className="badge mb-4 bg-teal-100 text-teal-700"><Sparkles className="h-3 w-3" /> Luyện thi TOEIC thế hệ mới</span>
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
          Hiểu <span className="bg-gradient-to-r from-brand-600 to-teal-500 bg-clip-text text-transparent">vì sao bạn sai</span>,<br /> không chỉ biết đáp án đúng
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          Phòng thi chia đôi màn hình như thi thật, AI phân tích bẫy, flashcard SRS và Daily Sprint 10 phút mỗi ngày để bứt phá điểm TOEIC.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <button onClick={demo} disabled={loading} className="btn-primary px-6 py-3 text-base">
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />} Dùng thử tài khoản Demo
          </button>
          <Link href="/register" className="btn-secondary px-6 py-3 text-base">Tạo tài khoản miễn phí</Link>
        </div>
        {err && <p className="mt-3 text-sm text-rose-600">{err}</p>}
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-4 pb-20 md:grid-cols-3">
        {PILLARS.map((p) => (
          <div key={p.title} className="card transition hover:-translate-y-1 hover:shadow-md">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700"><p.icon className="h-6 w-6" /></div>
            <h3 className="text-lg font-bold text-slate-900">{p.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{p.text}</p>
          </div>
        ))}
      </section>
      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">© ToeicPulse · Luyện thi TOEIC cùng AI</footer>
    </div>
  );
}
