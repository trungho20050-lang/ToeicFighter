"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Sparkles, UserCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthMascotAnimation } from "@/components/AuthMascotAnimation";
import { ErrorBox, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { cn, errMsg } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { User } from "@/types/toeic";

const LEVEL_OPTIONS = [
  "Mất gốc (< 350)",
  "Cơ bản (350–500)",
  "Trung cấp (500–650)",
  "Nâng cao (650+)",
];
const TARGET_PRESETS = [550, 650, 750, 850, 900];

function CompleteProfileInner() {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const { user, hydrated, accessToken, setUser } = useAuthStore();
  const nextPath = params.get("next")?.startsWith("/") ? params.get("next")! : "/dashboard";

  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [currentLevel, setCurrentLevel] = useState("Cơ bản (350–500)");
  const [targetScore, setTargetScore] = useState("650");
  const [examDate, setExamDate] = useState("");

  useEffect(() => {
    if (!user) return;
    setFullName((prev) => prev || user.fullName || "");
    if (user.phoneNumber) {
      const local = user.phoneNumber.startsWith("+84")
        ? `0${user.phoneNumber.slice(3)}`
        : user.phoneNumber;
      setPhoneNumber((prev) => prev || local);
    }
    if (user.currentLevel) setCurrentLevel(user.currentLevel);
    if (user.targetScore) setTargetScore(String(user.targetScore));
    if (user.examDate) setExamDate(user.examDate.slice(0, 10));
  }, [user]);

  useEffect(() => {
    if (hydrated && !accessToken) {
      router.replace("/login");
    }
  }, [hydrated, accessToken, router]);

  const saveMut = useMutation({
    mutationFn: () =>
      api.put<User>("/users/me/profile", {
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        currentLevel,
        targetScore: Number(targetScore) || 650,
        examDate: examDate.trim() || null,
      }),
    onSuccess: (updated) => {
      setUser(updated);
      void qc.invalidateQueries({ queryKey: ["me"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      router.replace(nextPath);
    },
  });

  if (!hydrated || !accessToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)]">
        <Spinner label="Đang tải thông tin tài khoản…" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] px-4 py-10">
      <div className="grid w-full max-w-4xl gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between gap-5 rounded-2xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 p-6 text-white shadow-card lg:col-span-5">
          <Link href="/" className="inline-flex items-center">
            <BrandLogo variant="full" theme="dark" size="sm" />
          </Link>
          <AuthMascotAnimation
            variant="login"
            caption="Hoàn thiện hồ sơ học viên!"
            subcaption="Nhập đầy đủ thông tin để ToeicPulse cá nhân hóa đề & nhắc lịch học."
          />
          <ul className="space-y-2 text-xs text-brand-100">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
              Đồng bộ tài khoản Google với hồ sơ TOEIC 990
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-300" aria-hidden="true" />
              Lưu số điện thoại hỗ trợ xác thực Test nhanh &amp; tư vấn lộ trình
            </li>
          </ul>
        </div>

        <div className="card p-6 sm:p-8 lg:col-span-7">
          <div className="mb-5 space-y-1">
            <span className="badge bg-brand-50 text-brand-700">
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" /> Bước bắt buộc · Đăng nhập Google
            </span>
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              Hoàn tất thông tin cá nhân
            </h1>
            <p className="text-sm text-slate-500">
              Tài khoản <b className="text-slate-700">{user?.email}</b> đã xác thực Google thành công. Vui lòng bổ sung thông tin trước khi vào học.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="cp-fullname" className="label">Họ và tên đầy đủ *</label>
              <input
                id="cp-fullname"
                name="fullName"
                autoComplete="name"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ví dụ: Hồ Trung…"
                className="input"
              />
            </div>

            <div>
              <label htmlFor="cp-phone" className="label">Số điện thoại Việt Nam *</label>
              <input
                id="cp-phone"
                name="phoneNumber"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Ví dụ: 0912345678…"
                className="input font-mono"
              />
            </div>

            <div>
              <span className="label">Trình độ tiếng Anh / TOEIC hiện tại *</span>
              <div className="grid grid-cols-2 gap-2">
                {LEVEL_OPTIONS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCurrentLevel(lvl)}
                    className={cn(
                      "cursor-pointer rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors",
                      currentLevel === lvl
                        ? "border-brand-600 bg-brand-50 text-brand-800"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300",
                    )}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="cp-target" className="label">Điểm mục tiêu TOEIC *</label>
                <div className="mb-1.5 flex flex-wrap gap-1">
                  {TARGET_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setTargetScore(String(p))}
                      className={cn(
                        "cursor-pointer rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold transition-colors",
                        Number(targetScore) === p
                          ? "border-brand-600 bg-brand-600 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:border-brand-300",
                      )}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <input
                  id="cp-target"
                  name="targetScore"
                  type="number"
                  inputMode="numeric"
                  min={250}
                  max={990}
                  step={5}
                  required
                  value={targetScore}
                  onChange={(e) => setTargetScore(e.target.value)}
                  className="input font-mono font-bold tabular-nums"
                />
              </div>

              <div>
                <label htmlFor="cp-date" className="label">Ngày dự kiến thi</label>
                <input
                  id="cp-date"
                  name="examDate"
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="input mt-6 font-mono"
                />
              </div>
            </div>

            {saveMut.isError && <ErrorBox error={errMsg(saveMut.error)} />}

            <button type="submit" disabled={saveMut.isPending} className="btn-primary w-full py-3">
              {saveMut.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              {saveMut.isPending ? "Đang lưu hồ sơ…" : "Hoàn tất & Vào học ngay"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function CompleteProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)]">
          <Spinner label="Đang tải…" />
        </div>
      }
    >
      <CompleteProfileInner />
    </Suspense>
  );
}
