"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2, Gauge, KeyRound, Loader2, Phone, ShieldCheck, ArrowRight, Sparkles, Clock,
} from "lucide-react";
import { api, loginWith } from "@/lib/api";
import { ErrorBox, PageHeader } from "@/components/ui";
import { QuickQuestion } from "@/components/QuickQuestion";
import { Radar7PartsChart } from "@/components/Charts";
import { cn, errMsg } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type {
  PlacementAnswerResult,
  PlacementQuestion,
  PlacementResult,
  PlacementStart,
  SendOtpResult,
  User,
} from "@/types/toeic";

export default function QuickTestPage() {
  const { user, accessToken, setUser } = useAuthStore();
  const isGoogle = !!accessToken && user?.authProvider === "GOOGLE";
  const isPhoneVerified = isGoogle && !!user?.phoneVerified;

  // Step 1: Google sign-in form (demo/OAuth)
  const [gEmail, setGEmail] = useState("");
  const [gName, setGName] = useState("");

  // Step 2: Phone + OTP state
  const [phone, setPhone] = useState("");
  const [otpSent, setOtpSent] = useState<SendOtpResult | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // Step 3: Quick Test state
  const [phase, setPhase] = useState<"ready" | "run" | "result">("ready");
  const [attemptId, setAttemptId] = useState<string | number>("");
  const [q, setQ] = useState<PlacementQuestion | null>(null);
  const [answered, setAnswered] = useState(0);
  const [total, setTotal] = useState(14);
  const [sel, setSel] = useState<string | null>(null);
  const [result, setResult] = useState<PlacementResult | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const qStartRef = useRef(Date.now());

  // Refresh current user profile when logged in to ensure authProvider/phoneVerified are up to date
  useEffect(() => {
    if (!accessToken) return;
    api.get<User>("/users/me").then(setUser).catch(() => {});
  }, [accessToken, setUser]);

  // OTP resend cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  // Quick test elapsed timer
  useEffect(() => {
    if (phase !== "run") return;
    const t = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const wrap = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    void wrap(async () => {
      await loginWith("/auth/google", {
        email: gEmail.trim() || "google.learner@gmail.com",
        fullName: gName.trim() || "Học viên Google",
      });
    });
  };

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    void wrap(async () => {
      const res = await api.post<SendOtpResult>("/auth/phone/send-otp", { phoneNumber: phone });
      setOtpSent(res);
      setCooldown(res.cooldownSec);
      setOtpCode("");
    });
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    void wrap(async () => {
      const updated = await api.post<User>("/auth/phone/verify-otp", {
        phoneNumber: phone,
        code: otpCode.trim(),
      });
      setUser(updated);
    });
  };

  const completeQuickTest = (id: string | number) =>
    wrap(async () => {
      const r = await api.post<PlacementResult>(`/quick-test/${id}/complete`);
      setResult(r);
      setPhase("result");
      try {
        const u = await api.get<User>("/users/me");
        setUser(u);
      } catch { /* ignore */ }
    });

  const startQuickTest = () =>
    wrap(async () => {
      const r = await api.post<PlacementStart>("/quick-test/start");
      setAttemptId(r.attemptId);
      setQ(r.question);
      setAnswered(r.answered);
      setTotal(r.total);
      setSel(null);
      setElapsedSec(0);
      qStartRef.current = Date.now();
      setPhase("run");
    });

  const submitAnswer = () => {
    if (!q || !sel) return;
    void wrap(async () => {
      const r = await api.post<PlacementAnswerResult>(`/quick-test/${attemptId}/answer`, {
        questionId: q.id,
        selectedOption: sel,
        timeSpentSec: Math.max(1, Math.round((Date.now() - qStartRef.current) / 1000)),
      });
      setAnswered(r.answered);
      if (r.done || !r.question) {
        setQ(null);
        await completeQuickTest(attemptId);
        return;
      }
      setQ(r.question);
      setSel(null);
      qStartRef.current = Date.now();
    });
  };

  const activeStep = !isGoogle ? 1 : !isPhoneVerified ? 2 : 3;
  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Test nhanh trình độ TOEIC"
        subtitle="Kiểm tra nhanh năng lực 7 Part trong ~10–15 phút. Yêu cầu đăng nhập Google và xác thực số điện thoại bằng mã OTP."
      />

      {/* 3-Step Verification Progress Stepper */}
      <ol aria-label="Tiến trình xác thực Test nhanh" className="grid gap-3 sm:grid-cols-3">
        {[
          { step: 1, title: "Đăng nhập Google", done: isGoogle, icon: ShieldCheck },
          { step: 2, title: "Xác thực SĐT (OTP)", done: isPhoneVerified, icon: Phone },
          { step: 3, title: "Làm bài Test nhanh", done: phase === "result", icon: Gauge },
        ].map((s) => {
          const current = activeStep === s.step && !s.done;
          return (
            <li
              key={s.step}
              className={cn(
                "flex items-center gap-3 rounded-2xl border p-3.5 text-sm font-semibold transition",
                s.done
                  ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
                  : current
                  ? "border-brand-500 bg-brand-50/80 text-brand-900 shadow-xs"
                  : "border-slate-200 bg-white text-slate-400",
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold",
                  s.done
                    ? "bg-emerald-600 text-white"
                    : current
                    ? "bg-brand-600 text-white"
                    : "bg-slate-100 text-slate-500",
                )}
              >
                {s.done ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : s.step}
              </span>
              <span className="truncate">{s.title}</span>
            </li>
          );
        })}
      </ol>

      {err && <ErrorBox error={err} />}

      {/* STEP 1: Google Sign-In Gate */}
      {activeStep === 1 && (
        <div className="card space-y-5 p-6 sm:p-8">
          <div className="space-y-1.5">
            <span className="badge bg-brand-100 text-brand-800">Bước 1 / 3 · Bắt buộc</span>
            <h2 className="text-xl font-extrabold text-slate-900">Đăng nhập bằng tài khoản Google</h2>
            <p className="text-sm text-slate-600">
              {accessToken && user?.authProvider !== "GOOGLE"
                ? `Bạn đang đăng nhập bằng email/mật khẩu (${user?.email}). Hãy liên kết hoặc đăng nhập bằng tài khoản Google để mở khóa bài Test nhanh.`
                : "Để lưu kết quả đánh giá trình độ và lộ trình 30 ngày, vui lòng đăng nhập bằng tài khoản Google."}
            </p>
          </div>

          <form onSubmit={handleGoogleSignIn} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="qt-gemail" className="label">Email Google (tùy chọn cho bản Demo)</label>
                <input
                  id="qt-gemail"
                  type="email"
                  className="input"
                  placeholder="ban@gmail.com"
                  value={gEmail}
                  onChange={(e) => setGEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="qt-gname" className="label">Tên hiển thị</label>
                <input
                  id="qt-gname"
                  type="text"
                  className="input"
                  placeholder="Nguyễn Văn A"
                  value={gName}
                  onChange={(e) => setGName(e.target.value)}
                />
              </div>
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full py-3 text-base">
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ShieldCheck className="h-5 w-5" aria-hidden="true" />}
              Tiếp tục với Google
            </button>
          </form>
        </div>
      )}

      {/* STEP 2: Phone Number & SMS OTP Verification Gate */}
      {activeStep === 2 && (
        <div className="card space-y-6 p-6 sm:p-8">
          <div className="space-y-1.5">
            <span className="badge bg-accent-100 text-accent-700">Bước 2 / 3 · Xác thực SMS OTP</span>
            <h2 className="text-xl font-extrabold text-slate-900">Thêm số điện thoại &amp; nhận mã OTP</h2>
            <p className="text-sm text-slate-600">
              Nhập số điện thoại Việt Nam của bạn. Hệ thống sẽ gửi mã OTP gồm 6 chữ số (hiệu lực 5 phút) để xác thực trước khi vào bài Test nhanh.
            </p>
          </div>

          <form onSubmit={handleSendOtp} className="space-y-3">
            <label htmlFor="qt-phone" className="label">Số điện thoại</label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="qt-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                className="input font-mono"
                placeholder="0912 345 678 hoặc +84912345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <button
                type="submit"
                disabled={busy || cooldown > 0 || !phone.trim()}
                className="btn-primary shrink-0 px-5"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Phone className="h-4 w-4" aria-hidden="true" />}
                {cooldown > 0 ? `Gửi lại (${cooldown}s)` : otpSent ? "Gửi lại OTP" : "Gửi mã OTP"}
              </button>
            </div>
          </form>

          {otpSent && (
            <div className="space-y-4 border-t border-slate-100 pt-5">
              <div className="rounded-xl border border-brand-200 bg-brand-50/70 p-3.5 text-sm text-brand-900">
                Đã gửi mã OTP 6 chữ số tới số <b className="font-mono">{otpSent.maskedPhone}</b> (hiệu lực {Math.floor(otpSent.expiresInSec / 60)} phút).
              </div>

              {otpSent.devOtpPreview && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-amber-600" aria-hidden="true" />
                    <span>Chế độ Dev Sandbox (chưa gắn cổng SMS): mã OTP của bạn là <b className="font-mono text-base tracking-widest">{otpSent.devOtpPreview}</b></span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOtpCode(otpSent.devOtpPreview ?? "")}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    Điền nhanh mã
                  </button>
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <label htmlFor="qt-otp" className="label">Nhập mã OTP (6 chữ số)</label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="qt-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    className="input font-mono text-lg tracking-[0.35em]"
                    placeholder="••••••"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                  <button
                    type="submit"
                    disabled={busy || otpCode.length !== 6}
                    className="btn-accent shrink-0 px-6"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <KeyRound className="h-4 w-4" aria-hidden="true" />}
                    Xác thực OTP
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* STEP 3: Quick TOEIC Level Test */}
      {activeStep === 3 && phase === "ready" && (
        <div className="card space-y-5 p-6 text-center sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
            <Gauge className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <span className="badge bg-emerald-100 text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Đã xác thực Google &amp; SĐT ({user?.phoneNumber})
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900">Sẵn sàng kiểm tra trình độ TOEIC</h2>
            <p className="mx-auto max-w-xl text-sm leading-relaxed text-slate-600">
              Bài Test nhanh gồm <b>14 câu hỏi thích ứng</b> bao phủ cả 7 Part (Listening &amp; Reading). Độ khó tự điều chỉnh theo câu trả lời để ước lượng nhanh band điểm 990 và vẽ bản đồ Radar điểm yếu.
            </p>
          </div>
          <button onClick={startQuickTest} disabled={busy} className="btn-accent mx-auto px-7 py-3.5 text-base">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ArrowRight className="h-5 w-5" aria-hidden="true" />}
            Bắt đầu Test nhanh ngay
          </button>
        </div>
      )}

      {activeStep === 3 && phase === "run" && q && (
        <div className="card space-y-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm font-semibold text-slate-600">
              <span className="font-mono tabular-nums">Câu {Math.min(answered + 1, total)} / {total}</span>
              <span className="flex items-center gap-1.5 font-mono tabular-nums text-brand-700">
                <Clock className="h-4 w-4" aria-hidden="true" /> {mm}:{ss}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-brand-600 transition-all duration-300"
                style={{ width: `${Math.round((answered / total) * 100)}%` }}
              />
            </div>
          </div>

          <QuickQuestion
            key={String(q.id)}
            content={q.content}
            options={q.options}
            passageHtml={q.passageHtml}
            imageUrl={q.imageUrl}
            audioUrl={q.audioUrl}
            transcript={q.transcriptForVoice}
            partNumber={q.partNumber}
            selected={sel}
            onSelect={setSel}
          />

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button className="btn-primary px-6" disabled={!sel || busy} onClick={submitAnswer}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {answered + 1 >= total ? "Xem kết quả trình độ" : "Câu tiếp theo"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {activeStep === 3 && phase === "run" && !q && busy && (
        <div className="card py-12 text-center text-sm font-medium text-slate-600">
          Đang tổng hợp trình độ TOEIC và lộ trình học cá nhân hóa…
        </div>
      )}

      {activeStep === 3 && phase === "result" && result && (
        <div className="space-y-5">
          <div className="card bg-gradient-to-br from-brand-800 via-brand-700 to-brand-600 p-6 text-white sm:p-8">
            <div className="text-xs font-bold uppercase tracking-wider text-brand-200">Kết quả Test nhanh TOEIC</div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-5xl font-extrabold tabular-nums">{result.estimatedTotal}</span>
              <span className="font-mono text-xl text-brand-200">/ 990</span>
            </div>
            <div className="mt-1 text-base font-bold text-accent-200">{result.bandLabel}</div>
            <div className="mt-4 flex flex-wrap gap-6 border-t border-white/15 pt-4 text-sm">
              <span>Listening: <b className="font-mono">{result.estimatedListening}</b>/495</span>
              <span>Reading: <b className="font-mono">{result.estimatedReading}</b>/495</span>
              <span>Thời gian: <b className="font-mono">{mm}:{ss}</b></span>
            </div>
          </div>

          <div className="card">
            <h3 className="mb-2 font-bold text-slate-900">Biểu đồ Radar 7 Part</h3>
            <Radar7PartsChart data={result.radar} />
          </div>

          <div className="card space-y-3">
            <h3 className="font-bold text-slate-900">3 điểm yếu cần ưu tiên khắc phục</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {result.topWeaknesses.map((w, i) => (
                <div key={i} className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-sm">
                  <div className="font-bold text-rose-800">Part {w.part} — {w.label}</div>
                  <p className="mt-1 text-xs text-slate-700">{w.reason}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/daily-sprint" className="btn-accent px-6 py-3">Bắt đầu Daily Sprint 15 phút</Link>
            <Link href="/dashboard" className="btn-secondary px-6 py-3">Về Dashboard</Link>
          </div>
        </div>
      )}
    </div>
  );
}
