"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Activity, Loader2 } from "lucide-react";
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
    setLoading(true); setErr("");
    try { await loginWith(path, body); router.push("/dashboard"); }
    catch (e) { setErr(errMsg(e)); setLoading(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-teal-50 p-4">
      <div className="card w-full max-w-md p-8">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-xl font-extrabold text-brand-700"><Activity className="h-6 w-6 text-teal-500" /> ToeicPulse</Link>
        <h1 className="mb-6 text-center text-2xl font-bold">Đăng nhập</h1>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void run("/auth/login", { email, password }); }}>
          <div><label className="label">Email</label><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div><label className="label">Mật khẩu</label><input className="input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          {err && <ErrorBox error={err} />}
          <button className="btn-primary w-full" disabled={loading}>{loading && <Loader2 className="h-4 w-4 animate-spin" />} Đăng nhập</button>
        </form>
        <div className="my-4 text-center text-xs text-slate-400">hoặc</div>
        <div className="space-y-2">
          <button className="btn-secondary w-full" disabled={loading} onClick={() => run("/auth/google", { email: "google.demo@toeicpulse.vn", fullName: "Google Demo" })}>Tiếp tục với Google (demo)</button>
          <button className="btn-ghost w-full" disabled={loading} onClick={() => run("/auth/login", { email: "demo@toeicpulse.vn", password: "ToeicPulse123!" })}>Dùng thử tài khoản Demo</button>
        </div>
        <p className="mt-6 text-center text-sm text-slate-500">Chưa có tài khoản? <Link href="/register" className="font-semibold text-brand-600">Đăng ký</Link></p>
      </div>
    </div>
  );
}
