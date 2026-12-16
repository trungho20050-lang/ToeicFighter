"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Sparkles,
  UserPlus,
  LogIn,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthMascotAnimation } from "@/components/AuthMascotAnimation";
import { ErrorBox } from "@/components/ui";
import { API_BASE, loginWith } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";
import { cn, errMsg } from "@/lib/utils";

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

export function AuthSplitShell({ initialTab }: { initialTab: "login" | "register" }) {
  const router = useRouter();
  const rememberedUser = useAuthStore((s) => s.rememberedUser);
  const clearRememberedUser = useAuthStore((s) => s.clearRememberedUser);
  const [tab, setTab] = useState<"login" | "register">(initialTab);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register state
  const [fullName, setFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showRegPw, setShowRegPw] = useState(false);

  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (rememberedUser?.authProvider === "LOCAL" && !loginEmail) {
      setLoginEmail(rememberedUser.email);
    }
  }, [rememberedUser, loginEmail]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthErr = params.get("oauthError");
    if (oauthErr === "google_not_configured") {
      setErr("Đăng nhập Google OAuth chưa được cấu hình trên máy chủ.");
    } else if (oauthErr === "email_not_configured") {
      setErr("Cổng gửi email mã xác nhận 5 chữ số chưa được cấu hình trên máy chủ.");
    } else if (oauthErr === "account_locked") {
      setErr("Tài khoản của bạn đang bị quản trị viên tạm khóa. Vui lòng liên hệ hỗ trợ.");
    } else if (oauthErr === "google_oauth_failed") {
      setErr("Xác thực tài khoản Google không thành công. Vui lòng thử lại.");
    }
  }, []);

  const forgetThisDevice = async () => {
    clearRememberedUser();
    setLoginEmail("");
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forgetDevice: true }),
      });
    } catch {
      /* ignore network errors when clearing trusted cookie */
    }
  };

  const switchTab = (next: "login" | "register") => {
    setTab(next);
    setErr("");
    router.replace(next === "login" ? "/login" : "/register");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErr("");
    try {
      await loginWith("/auth/login", { email: loginEmail, password: loginPassword });
      router.push("/dashboard");
    } catch (e2) {
      setErr(errMsg(e2));
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setErr("Vui lòng nhập họ và tên đầy đủ.");
      return;
    }
    if (regPassword.length < 8) {
      setErr("Mật khẩu cần tối thiểu 8 ký tự.");
      return;
    }
    if (regPassword !== confirmPassword) {
      setErr("Mật khẩu xác nhận chưa trùng khớp.");
      return;
    }
    setLoading(true);
    setErr("");
    try {
      await loginWith("/auth/register", {
        fullName: fullName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        phoneNumber: phoneNumber.trim() || undefined,
      });
      router.push("/dashboard");
    } catch (e2) {
      setErr(errMsg(e2));
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Left Brand + Mascot Animation Panel */}
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 p-8 text-white lg:col-span-5 lg:flex xl:p-10">
        <Link href="/" className="inline-flex items-center">
          <BrandLogo variant="full" theme="dark" size="md" />
        </Link>

        <div className="my-6 space-y-5">
          <AuthMascotAnimation
            variant="login"
            caption={
              tab === "login"
                ? "Chào bạn quay lại ToeicPulse!"
                : "Tạo tài khoản cá nhân ToeicPulse!"
            }
            subcaption={
              tab === "login"
                ? "Đăng nhập để tiếp tục chuỗi ngày học & luyện đề chuẩn 990."
                : "Đăng ký nhanh chỉ trong vài giây để bắt đầu luyện thi TOEIC."
            }
          />

          <ul className="space-y-2.5 text-sm text-brand-100">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
              Lưu tiến độ bài thi, Flashcard SM-2 và chuỗi học theo giờ Việt Nam
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
              Hỗ trợ cả tài khoản cá nhân ToeicPulse &amp; Google OAuth 2.0
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
              Tài khoản Google mới sẽ nhập thêm họ tên &amp; số điện thoại liên hệ
            </li>
          </ul>
        </div>

        <div className="flex items-center gap-2 text-xs text-brand-200">
          <ShieldCheck className="h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
          Bảo mật phiên đăng nhập bằng JWT &amp; xác thực OTP 2 lớp
        </div>
      </div>

      {/* Right Interactive Auth Form */}
      <div className="flex items-center justify-center bg-[var(--color-canvas)] p-4 sm:p-6 lg:col-span-7">
        <div className="card w-full max-w-lg p-6 sm:p-8">
          <div className="mb-5 space-y-4 lg:hidden">
            <div className="flex justify-center">
              <Link href="/" className="inline-flex items-center">
                <BrandLogo variant="full" theme="light" size="sm" />
              </Link>
            </div>
            <AuthMascotAnimation variant="login" />
          </div>

          {/* Segmented Tab Switcher */}
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchTab("login")}
              className={cn(
                "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold transition-[background-color,color,box-shadow]",
                tab === "login"
                  ? "bg-white text-brand-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => switchTab("register")}
              className={cn(
                "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-bold transition-[background-color,color,box-shadow]",
                tab === "register"
                  ? "bg-white text-brand-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Tạo tài khoản
            </button>
          </div>

          {tab === "login" ? (
            <>
              <div className="mb-5 space-y-1">
                <h1 className="font-display text-2xl font-extrabold text-slate-900">
                  Đăng nhập ToeicPulse
                </h1>
                <p className="text-sm text-slate-500">
                  Dùng tài khoản cá nhân ToeicPulse hoặc tiếp tục nhanh với Google.
                </p>
              </div>

              {rememberedUser && (
                <div className="mb-5 rounded-2xl border border-brand-200 bg-brand-50/70 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-extrabold text-white">
                        {rememberedUser.fullName.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-bold text-slate-900">
                            {rememberedUser.fullName}
                          </span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-brand-700 shadow-sm">
                            {rememberedUser.authProvider === "GOOGLE" ? "Google đã ghi nhớ" : "Đã ghi nhớ"}
                          </span>
                        </div>
                        <div className="truncate text-xs text-slate-600">{rememberedUser.email}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void forgetThisDevice()}
                      className="shrink-0 cursor-pointer text-xs font-semibold text-slate-500 hover:text-rose-600 hover:underline"
                    >
                      Quên thiết bị này
                    </button>
                  </div>
                  {rememberedUser.authProvider === "GOOGLE" && (
                    <a
                      href={`${API_BASE}/api/auth/google/start?next=/dashboard&login_hint=${encodeURIComponent(rememberedUser.email)}`}
                      className="btn-primary mt-3 w-full justify-center py-2.5 text-sm"
                    >
                      <GoogleIcon /> Tiếp tục nhanh với Google (không cần OTP lại)
                    </a>
                  )}
                </div>
              )}

              <form className="space-y-4" onSubmit={handleLogin}>
                <div>
                  <label htmlFor="login-email" className="label">Email</label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="input"
                  />
                </div>
                <div>
                  <label htmlFor="login-password" className="label">Mật khẩu</label>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="password"
                      type={showLoginPw ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="input pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPw((v) => !v)}
                      aria-label={showLoginPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showLoginPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                    </button>
                  </div>
                </div>

                {err && <ErrorBox error={err} />}

                <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {loading ? "Đang đăng nhập…" : "Đăng nhập ngay"}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                <span>hoặc</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <a
                href={`${API_BASE}/api/auth/google/start?next=/dashboard${rememberedUser?.authProvider === "GOOGLE" ? "&switch=1" : ""}`}
                className="btn-secondary w-full py-2.5"
              >
                <GoogleIcon />{" "}
                {rememberedUser?.authProvider === "GOOGLE"
                  ? "Dùng tài khoản Google khác"
                  : "Tiếp tục với Google"}
              </a>
              <p className="mt-2.5 text-center text-[11px] text-slate-500">
                Thiết bị đã xác thực được ghi nhớ 30 ngày để đăng nhập lại nhanh chóng.
              </p>
            </>
          ) : (
            <>
              <div className="mb-5 space-y-1">
                <h1 className="font-display text-2xl font-extrabold text-slate-900">
                  Tạo tài khoản cá nhân
                </h1>
                <p className="text-sm text-slate-500">
                  Đăng ký tài khoản riêng ToeicPulse nhanh chóng chỉ với thông tin cơ bản.
                </p>
              </div>

              <form className="space-y-3.5" onSubmit={handleRegister}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-name" className="label">Họ và tên đầy đủ *</label>
                    <input
                      id="reg-name"
                      name="fullName"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="input"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="label">Số điện thoại (VN)</label>
                    <input
                      id="reg-phone"
                      name="phoneNumber"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="input font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-email" className="label">Email *</label>
                  <input
                    id="reg-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="input"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-pass" className="label">Mật khẩu (≥ 8 ký tự) *</label>
                    <div className="relative">
                      <input
                        id="reg-pass"
                        name="password"
                        type={showRegPw ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={8}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        className="input pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPw((v) => !v)}
                        aria-label={showRegPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showRegPw ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="reg-pass-confirm" className="label">Nhập lại mật khẩu *</label>
                    <input
                      id="reg-pass-confirm"
                      name="confirmPassword"
                      type={showRegPw ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="input"
                    />
                  </div>
                </div>

                {err && <ErrorBox error={err} />}

                <button type="submit" className="btn-primary w-full py-3" disabled={loading}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {!loading && <Sparkles className="h-4 w-4" aria-hidden="true" />}
                  {loading ? "Đang tạo tài khoản…" : "Tạo tài khoản ToeicPulse"}
                </button>
              </form>

              <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                <span>hoặc</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <a
                href={`${API_BASE}/api/auth/google/start?next=/dashboard`}
                className="btn-secondary w-full py-2.5"
              >
                <GoogleIcon /> Đăng ký nhanh bằng Google
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
