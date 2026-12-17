"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen, Flame, Gamepad2, Gauge, Home, LayoutDashboard, Library, Menu, X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";
import type { User } from "@/types/toeic";

const PUBLIC_NAV = [
  { href: "/", label: "Trang chủ", icon: Home },
  { href: "/vocabulary", label: "600 Từ vựng", icon: BookOpen },
  { href: "/quick-test", label: "Test nhanh", icon: Gauge },
  { href: "/exams", label: "Kho đề thi", icon: Library },
  { href: "/minigames", label: "Minigame", icon: Gamepad2 },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { accessToken, user, setUser } = useAuthStore();
  const [menuOpen, setMenuOpen] = useState(false);

  const meQ = useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<User>("/users/me"),
    enabled: !!accessToken,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (meQ.data) setUser(meQ.data);
  }, [meQ.data, setUser]);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <>
      <a href="#main-content" className="skip-link">
        Bỏ qua đến nội dung chính
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-[var(--header-height)] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <BrandLogo variant="full" theme="light" size="md" />
          </Link>

          <nav aria-label="Điều hướng chính" className="hidden items-center gap-1 md:flex">
            {PUBLIC_NAV.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                    active
                      ? "bg-brand-50 font-semibold text-brand-700"
                      : "font-medium text-slate-600 hover:bg-slate-100/80 hover:text-slate-900",
                  )}
                >
                  <item.icon
                    className={cn("h-4 w-4 shrink-0", active ? "text-brand-600" : "text-slate-400")}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="hidden shrink-0 items-center gap-2 md:flex">
            {accessToken ? (
              <>
                {user && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold",
                      user.studiedToday
                        ? "bg-accent-100 text-accent-700"
                        : user.streakAtRisk
                          ? "border border-dashed border-amber-400 bg-amber-50 text-amber-800"
                          : "bg-slate-100 text-slate-600",
                    )}
                    title={
                      user.studiedToday
                        ? `Đã hoàn thành học hôm nay — chuỗi ${user.streakDays} ngày!`
                        : user.streakAtRisk
                          ? `Học 1 bài hôm nay để giữ chuỗi ${user.streakDays} ngày!`
                          : "Học 1 bài hôm nay để bắt đầu chuỗi!"
                    }
                  >
                    <Flame
                      className={cn("h-3.5 w-3.5", user.studiedToday ? "text-accent-600" : user.streakAtRisk ? "text-amber-600" : "text-slate-400")}
                      aria-hidden="true"
                    />
                    <span className="font-mono tabular-nums">{user.streakDays}</span>
                  </span>
                )}
                <Link href="/dashboard" className="btn-primary py-2">
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                  Vào Dashboard
                </Link>
              </>
            ) : (
              <>
                <Link href="/login" className="btn-ghost py-2">
                  Đăng nhập
                </Link>
                <Link href="/register" className="btn-primary py-2">
                  Bắt đầu miễn phí
                </Link>
              </>
            )}
          </div>

          {/* Mobile Controls */}
          <div className="flex items-center gap-1.5 md:hidden">
            {accessToken ? (
              <Link href="/dashboard" className="btn-primary px-3 py-2 text-xs">
                Dashboard
              </Link>
            ) : (
              <Link href="/login" className="btn-secondary px-3 py-2 text-xs">
                Đăng nhập
              </Link>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Đóng menu" : "Mở menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-site-menu"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Panel */}
        {menuOpen && (
          <>
            <div
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
              className="fixed inset-x-0 bottom-0 top-[var(--header-height)] z-30 bg-slate-900/35 backdrop-blur-[1px] md:hidden"
            />
            <div
              id="mobile-site-menu"
              role="region"
              aria-label="Menu điều hướng di động"
              className="relative z-40 max-h-[calc(100vh-var(--header-height))] overflow-y-auto overscroll-contain border-b border-slate-200 bg-white px-4 py-4 shadow-lg md:hidden"
            >
              <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
                {PUBLIC_NAV.map((item) => {
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                        active
                          ? "bg-brand-600 text-white"
                          : "text-slate-700 hover:bg-brand-50 hover:text-brand-800",
                      )}
                    >
                      <item.icon
                        className={cn("h-4 w-4 shrink-0", active ? "text-brand-100" : "text-slate-400")}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
                {accessToken ? (
                  <Link href="/dashboard" className="btn-primary w-full justify-center">
                    <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    Vào Dashboard học tập
                  </Link>
                ) : (
                  <>
                    <Link href="/register" className="btn-primary w-full justify-center">
                      Tạo tài khoản miễn phí
                    </Link>
                    <Link href="/login" className="btn-secondary w-full justify-center">
                      Đăng nhập
                    </Link>
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </header>
    </>
  );
}
