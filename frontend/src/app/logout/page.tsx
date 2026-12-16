"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Flame, LogIn } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthMascotAnimation } from "@/components/AuthMascotAnimation";
import { logoutSession } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";

export default function LogoutPage() {
  const qc = useQueryClient();
  const executedRef = useRef(false);
  const [summary, setSummary] = useState<{ name: string; streakDays: number }>({
    name: "",
    streakDays: 0,
  });
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (executedRef.current) return;
    executedRef.current = true;
    const currentUser = useAuthStore.getState().user;
    setSummary({
      name: currentUser?.fullName || "",
      streakDays: currentUser?.streakDays || 0,
    });
    void logoutSession().finally(() => {
      qc.clear();
      setDone(true);
    });
  }, [qc]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] px-4 py-10">
      <div className="card w-full max-w-lg space-y-6 p-6 text-center sm:p-8">
        <div className="flex justify-center">
          <Link href="/" className="inline-flex items-center">
            <BrandLogo variant="full" theme="light" size="md" />
          </Link>
        </div>

        <AuthMascotAnimation
          variant="logout"
          caption={
            summary.name
              ? `Tạm biệt ${summary.name}, hẹn gặp lại nhé!`
              : "Hẹn gặp lại bạn ở buổi học tiếp theo!"
          }
          subcaption="Phiên đăng nhập đã được đăng xuất an toàn trên thiết bị này."
        />

        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3.5 py-1 text-xs font-bold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {done ? "Đã đăng xuất thành công" : "Đang hoàn tất đăng xuất…"}
          </div>
          {summary.streakDays > 0 && (
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-accent-700">
              <Flame className="h-4 w-4 text-accent-600" aria-hidden="true" />
              Chuỗi học <span className="font-mono font-bold tabular-nums">{summary.streakDays}</span> ngày của bạn vẫn được bảo toàn!
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link href="/login" className="btn-primary flex-1 justify-center py-2.5">
            <LogIn className="h-4 w-4" aria-hidden="true" />
            Đăng nhập lại
          </Link>
          <Link href="/" className="btn-secondary flex-1 justify-center py-2.5">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Về trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
