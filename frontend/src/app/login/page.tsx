"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Activity, Loader2, CheckCircle2, ArrowRight, Sparkles } from "lucide-react";
import { loginWith } from "@/lib/api";
import { errMsg } from "@/lib/utils";
import { ErrorBox } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const run = async (path: "/auth/login" | "/auth/google", body: unknown) => {
    setLoading(true);
    setErr("");
    try {
      await loginWith(path, body);
      router.push("/dashboard");
    } catch (e) {
      setErr(errMsg(e));
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 p-10 text-white lg:col-span-5 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 text-xl font-extrabold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-brand-200">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </span>
          ToeicPulse
        </Link>

        <div className="space-y-5">
          <span className="badge bg-white/15 text-brand-100">
            <Sparkles className="h-3.5 w-3.5 text-accent-400" aria-hidden="true" /> Weakness-First TOEIC
          </span>
          <h2 className="text-3xl font-extrabold leading-tight">
            Quay lại chuỗi học 15 phút mỗi ngày của bạn.
          </h2>
          <ul className="space-y-3 text-sm text-brand-100">
            <li className="flex items-center gap-2.5"><CheckCircle2 className="h-4 w-4 text-brand-300" aria-hidden="true" /> Tự động khôi phục bài thi đang làm dở</li>
            <li className="flex items-center gap-2.5"><CheckCircle2 className="h-4 w-4 text-brand-300" aria-hidden="true" /> AI phân tích bẫy &amp; Sổ tay lỗi sai cá nhân</li>
            <li className="flex items-center gap-2.5"><CheckCircle2 className="h-4 w-4 text-brand-300" aria-hidden="true" /> Ôn Flashcard SM-2 đúng lịch để nhớ lâu</li>
          </ul>
        </div>

        <div className="rounded-2xl bg-white/10 p-4 text-xs text-brand-100">
          <div className="font-semibold text-white">Tài khoản trải nghiệm nhanh</div>
          <div className="mt-1 font-mono">demo@toeicpulse.vn / ToeicPulse123!</div>
          <div className="mt-0.5 font-mono text-brand-200">admin@toeicpulse.vn / AdminPulse123!</div>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex items-center justify-center bg-[var(--color-canvas)] p-6 lg:col-span-7">
        <div className="card w-full max-w-md p-7 sm:p-8">
          <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-xl font-extrabold text-slate-900 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            Toeic<span className="text-brand-600">Pulse</span>
          </Link>

          <div className="mb-6 space-y-1">
            <h1 className="text-2xl font-extrabold text-slate-900">Đăng nhập</h1>
            <p className="text-sm text-slate-500">Tiếp tục hành trình chinh phục mục tiêu TOEIC.</p>
          </div>

          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run("/auth/login", { email, password }); }}>
            <div>
              <label htmlFor="login-email" className="label">Email</label>
              <input id="login-email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ban@example.com" />
            </div>
            <div>
              <label htmlFor="login-password" className="label">Mật khẩu</label>
              <input id="login-password" className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" />
            </div>
            {err && <ErrorBox error={err} />}
            <button className="btn-primary w-full py-3" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Đăng nhập
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            <span>hoặc</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              className="btn-accent w-full"
              disabled={loading}
              onClick={() => run("/auth/login", { email: "demo@toeicpulse.vn", password: "ToeicPulse123!" })}
            >
              Dùng thử tài khoản Demo (PRO) <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn-secondary w-full"
              disabled={loading}
              onClick={() => run("/auth/google", { email: "google.demo@toeicpulse.vn", fullName: "Google Demo" })}
            >
              Tiếp tục với Google (Demo)
            </button>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            Chưa có tài khoản?{" "}
            <Link href="/register" className="font-semibold text-brand-700 hover:underline">Đăng ký miễn phí</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
