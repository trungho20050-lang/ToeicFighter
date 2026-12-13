"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Activity, Loader2, Target, Sparkles } from "lucide-react";
import { API_BASE, loginWith } from "@/lib/api";
import { errMsg } from "@/lib/utils";
import { ErrorBox } from "@/components/ui";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const [f, setF] = useState({ fullName: "", email: "", password: "", targetScore: "750", examDate: "" });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.password.length < 8) { setErr("Mật khẩu cần ít nhất 8 ký tự"); return; }
    setLoading(true);
    setErr("");
    try {
      await loginWith("/auth/register", {
        fullName: f.fullName,
        email: f.email,
        password: f.password,
        targetScore: f.targetScore ? Number(f.targetScore) : undefined,
        examDate: f.examDate || undefined,
      });
      router.push("/dashboard");
    } catch (e2) {
      setErr(errMsg(e2));
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 p-10 text-white lg:col-span-5 lg:flex">
        <Link href="/" className="flex items-center gap-2.5 text-xl font-extrabold">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-brand-200">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </span>
          ToeicPulse
        </Link>
        <div className="space-y-4">
          <span className="badge bg-white/15 text-brand-100">
            <Sparkles className="h-3.5 w-3.5 text-accent-400" aria-hidden="true" /> Onboarding 15 phút
          </span>
          <h2 className="text-3xl font-extrabold leading-tight">
            Đặt mục tiêu điểm và nhận lộ trình cá nhân hóa 30 ngày.
          </h2>
          <p className="text-sm leading-relaxed text-brand-100">
            Ngay sau khi đăng ký, bạn có thể làm bài Placement thích ứng 15 phút để vẽ bản đồ Radar 7 Part và tìm ra 3 điểm yếu chí mạng nhất.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-brand-200">
          <Target className="h-4 w-4 text-accent-400" aria-hidden="true" /> Miễn phí trọn đời bộ đề chuẩn &amp; chấm điểm 990
        </div>
      </div>

      <div className="flex items-center justify-center bg-[var(--color-canvas)] p-6 lg:col-span-7">
        <div className="card w-full max-w-md p-7 sm:p-8">
          <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-xl font-extrabold text-slate-900 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            Toeic<span className="text-brand-600">Pulse</span>
          </Link>

          <div className="mb-6 space-y-1">
            <h1 className="text-2xl font-extrabold text-slate-900">Tạo tài khoản</h1>
            <p className="text-sm text-slate-500">Thiết lập điểm mục tiêu và ngày thi dự kiến của bạn.</p>
          </div>

          <form className="space-y-4" onSubmit={submit}>
            <div>
              <label htmlFor="reg-name" className="label">Họ và tên</label>
              <input id="reg-name" className="input" autoComplete="name" required value={f.fullName} onChange={set("fullName")} placeholder="Nguyễn Văn A" />
            </div>
            <div>
              <label htmlFor="reg-email" className="label">Email</label>
              <input id="reg-email" className="input" type="email" autoComplete="email" required value={f.email} onChange={set("email")} placeholder="ban@example.com" />
            </div>
            <div>
              <label htmlFor="reg-pass" className="label">Mật khẩu (tối thiểu 8 ký tự)</label>
              <input id="reg-pass" className="input" type="password" autoComplete="new-password" required minLength={8} value={f.password} onChange={set("password")} placeholder="••••••••" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-target" className="label">Điểm mục tiêu</label>
                <input id="reg-target" className="input font-mono" type="number" min={250} max={990} step={5} value={f.targetScore} onChange={set("targetScore")} />
              </div>
              <div>
                <label htmlFor="reg-date" className="label">Ngày thi dự kiến</label>
                <input id="reg-date" className="input" type="date" value={f.examDate} onChange={set("examDate")} />
              </div>
            </div>
            {err && <ErrorBox error={err} />}
            <button className="btn-primary w-full py-3" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Tạo tài khoản
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <span className="h-px flex-1 bg-slate-200" />
            <span>hoặc</span>
            <span className="h-px flex-1 bg-slate-200" />
          </div>

          <a
            href={`${API_BASE}/api/auth/google/start?next=/dashboard`}
            className="btn-secondary w-full py-2.5"
          >
            <GoogleIcon /> Đăng ký bằng Google
          </a>

          <p className="mt-6 text-center text-sm text-slate-500">
            Đã có tài khoản?{" "}
            <Link href="/login" className="font-semibold text-brand-700 hover:underline">Đăng nhập</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
