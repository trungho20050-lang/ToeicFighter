"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Loader2, MailCheck, RotateCw, ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { api } from "@/lib/api";
import { ErrorBox, Spinner } from "@/components/ui";
import { errMsg } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { AuthResult } from "@/types/toeic";

function VerifyEmailInner() {
  const router = useRouter();
  const params = useSearchParams();
  const pendingToken = params.get("token") || "";
  const maskedEmail = params.get("email") || "email của bạn";
  const nextPath = params.get("next")?.startsWith("/") ? params.get("next")! : "/dashboard";

  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(60);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 5 || !pendingToken) return;
    setBusy(true);
    setErr("");
    setInfo("");
    try {
      const res = await api.post<AuthResult & { next?: string; needsProfileCompletion?: boolean }>(
        "/auth/email-otp/verify",
        { pendingToken, code },
      );
      useAuthStore.getState().setSession(res.accessToken, res.refreshToken, res.user);
      const targetNext = res.next || nextPath;
      const mustCompleteProfile =
        res.needsProfileCompletion ||
        (res.user.authProvider === "GOOGLE" &&
          res.user.profileCompleted === false &&
          res.user.role !== "ADMIN");
      if (mustCompleteProfile) {
        router.replace(`/auth/complete-profile?next=${encodeURIComponent(targetNext)}`);
      } else {
        router.replace(targetNext);
      }
    } catch (e2) {
      setErr(errMsg(e2));
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!pendingToken || cooldown > 0) return;
    setResending(true);
    setErr("");
    setInfo("");
    try {
      const res = await api.post<{ maskedEmail: string; cooldownSec: number }>("/auth/email-otp/resend", { pendingToken });
      setCooldown(res.cooldownSec || 60);
      setInfo(`Đã gửi lại mã xác nhận 5 chữ số tới ${res.maskedEmail}.`);
    } catch (e2) {
      setErr(errMsg(e2));
    } finally {
      setResending(false);
    }
  };

  if (!pendingToken) {
    return (
      <div className="card w-full max-w-md space-y-4 p-8 text-center">
        <Link href="/" className="mx-auto inline-flex items-center justify-center">
          <BrandLogo variant="full" theme="light" size="sm" />
        </Link>
        <ErrorBox error="Thiếu mã phiên xác thực. Vui lòng đăng nhập lại bằng Google." />
        <Link href="/login" className="btn-primary w-full">Quay lại trang đăng nhập</Link>
      </div>
    );
  }

  return (
    <div className="card w-full max-w-md space-y-6 p-7 sm:p-8">
      <div className="text-center">
        <Link href="/" className="mb-5 inline-flex items-center justify-center">
          <BrandLogo variant="full" theme="light" size="md" />
        </Link>
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <MailCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">Xác nhận mã 5 chữ số</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Chúng tôi vừa gửi email chứa mã xác nhận 5 chữ số tới{" "}
          <b className="font-mono text-slate-900">{maskedEmail}</b>. Vui lòng kiểm tra hộp thư (kể cả mục Spam/Quảng cáo).
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="email-otp-code" className="label">Mã xác nhận (5 chữ số)</label>
          <input
            id="email-otp-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={5}
            required
            className="input text-center font-mono text-2xl font-extrabold tracking-[0.5em]"
            placeholder="•••••"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 5))}
          />
        </div>

        {info && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{info}</div>
        )}
        {err && <ErrorBox error={err} />}

        <button type="submit" disabled={busy || code.length !== 5} className="btn-primary w-full py-3 text-base">
          {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <KeyRound className="h-5 w-5" aria-hidden="true" />}
          Xác nhận đăng nhập
        </button>
      </form>

      <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium text-slate-500 hover:text-slate-800">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Đăng nhập lại
        </Link>
        <button
          type="button"
          onClick={resend}
          disabled={resending || cooldown > 0}
          className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-brand-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
        >
          <RotateCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} aria-hidden="true" />
          {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại mã"}
        </button>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] p-4">
      <Suspense fallback={<Spinner />}>
        <VerifyEmailInner />
      </Suspense>
    </div>
  );
}
