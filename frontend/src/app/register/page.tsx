"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Activity, Loader2 } from "lucide-react";
import { loginWith } from "@/lib/api";
import { errMsg } from "@/lib/utils";
import { ErrorBox } from "@/components/ui";

export default function RegisterPage() {
  const router = useRouter();
  const [f, setF] = useState({ fullName: "", email: "", password: "", targetScore: "750", examDate: "" });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.password.length < 8) { setErr("Mật khẩu cần ít nhất 8 ký tự"); return; }
    setLoading(true); setErr("");
    try {
      await loginWith("/auth/register", {
        fullName: f.fullName, email: f.email, password: f.password,
        targetScore: f.targetScore ? Number(f.targetScore) : undefined, examDate: f.examDate || undefined,
      });
      router.push("/dashboard");
    } catch (e2) { setErr(errMsg(e2)); setLoading(false); }
  };
  const google = async () => {
    setLoading(true); setErr("");
    try { await loginWith("/auth/google", { email: f.email || undefined, fullName: f.fullName || undefined }); router.push("/dashboard"); }
    catch (e2) { setErr(errMsg(e2)); setLoading(false); }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-teal-50 p-4">
      <div className="card w-full max-w-md p-8">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-xl font-extrabold text-brand-700"><Activity className="h-6 w-6 text-teal-500" /> ToeicPulse</Link>
        <h1 className="mb-6 text-center text-2xl font-bold">Tạo tài khoản</h1>
        <form className="space-y-4" onSubmit={submit}>
          <div><label className="label">Họ và tên</label><input className="input" required value={f.fullName} onChange={set("fullName")} /></div>
          <div><label className="label">Email</label><input className="input" type="email" required value={f.email} onChange={set("email")} /></div>
          <div><label className="label">Mật khẩu</label><input className="input" type="password" required minLength={8} value={f.password} onChange={set("password")} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Điểm mục tiêu</label><input className="input" type="number" min={10} max={990} step={5} value={f.targetScore} onChange={set("targetScore")} /></div>
            <div><label className="label">Ngày thi dự kiến</label><input className="input" type="date" value={f.examDate} onChange={set("examDate")} /></div>
          </div>
          {err && <ErrorBox error={err} />}
          <button className="btn-primary w-full" disabled={loading}>{loading && <Loader2 className="h-4 w-4 animate-spin" />} Đăng ký</button>
        </form>
        <div className="my-4 text-center text-xs text-slate-400">hoặc</div>
        <button className="btn-secondary w-full" disabled={loading} onClick={google}>Đăng ký bằng Google (demo)</button>
        <p className="mt-6 text-center text-sm text-slate-500">Đã có tài khoản? <Link href="/login" className="font-semibold text-brand-600">Đăng nhập</Link></p>
      </div>
    </div>
  );
}
