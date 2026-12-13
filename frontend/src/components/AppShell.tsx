"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Library, Compass, Zap, BookX, Layers, LineChart, Settings, LogOut, Menu, X, Activity, Flame, Gauge,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { logoutSession } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/quick-test", label: "Test nhanh", icon: Gauge },
  { href: "/exams", label: "Kho đề thi", icon: Library },
  { href: "/placement", label: "Placement 15p", icon: Compass },
  { href: "/daily-sprint", label: "Daily Sprint", icon: Zap },
  { href: "/mistakes", label: "Sổ lỗi sai", icon: BookX },
  { href: "/flashcards", label: "Flashcard SRS", icon: Layers },
  { href: "/analytics", label: "Phân tích & Pace", icon: LineChart },
];
const PUBLIC = ["/", "/login", "/register", "/auth/callback", "/auth/verify-email"];
const PUBLIC_OR_AUTH = ["/quick-test"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const { user, accessToken, hydrated, logout } = useAuthStore();
  const [open, setOpen] = useState(false);
  const isPublic = PUBLIC.includes(pathname);
  const isFlexible = PUBLIC_OR_AUTH.includes(pathname);
  const focus = pathname.startsWith("/exam/");

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (hydrated && !accessToken && !isPublic && !isFlexible) router.replace("/login");
  }, [hydrated, accessToken, isPublic, isFlexible, router]);
  useEffect(() => {
    if (hydrated && accessToken && (pathname === "/login" || pathname === "/register")) router.replace("/dashboard");
  }, [hydrated, accessToken, pathname, router]);
  useEffect(() => { void useAuthStore.persist.rehydrate(); }, []);

  if (isPublic) return <>{children}</>;
  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] text-sm font-medium text-slate-500">
        Đang khởi tạo phiên học…
      </div>
    );
  }
  if (!accessToken && isFlexible) {
    return (
      <div className="min-h-screen bg-[var(--color-canvas)]">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
            <Link href="/" className="flex items-center gap-2.5 text-lg font-extrabold text-slate-900">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
                <Activity className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>Toeic<span className="text-brand-600">Pulse</span></span>
            </Link>
            <Link href="/login" className="btn-secondary text-xs">Đăng nhập</Link>
          </div>
        </header>
        <main className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    );
  }
  if (!accessToken) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-canvas)] text-sm font-medium text-slate-500">
        Đang chuyển tới trang đăng nhập…
      </div>
    );
  }
  if (focus) return <>{children}</>;

  const items = user?.role === "ADMIN" ? [...NAV, { href: "/admin/exams", label: "Admin CMS", icon: Settings }] : NAV;
  const doLogout = async () => { await logoutSession(); qc.clear(); router.replace("/"); };

  const links = (
    <nav aria-label="Điều hướng chính" className="flex flex-col gap-1">
      {items.map((it) => {
        const active = pathname === it.href || pathname.startsWith(it.href + "/");
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
              active
                ? "bg-brand-600 text-white shadow-sm"
                : "text-slate-600 hover:bg-brand-50/70 hover:text-brand-800",
            )}
          >
            <it.icon
              className={cn("h-4 w-4 shrink-0 transition-colors", active ? "text-brand-100" : "text-slate-400 group-hover:text-brand-600")}
              aria-hidden="true"
            />
            <span>{it.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white px-4 py-5 lg:flex">
        <Link
          href="/dashboard"
          className="mb-7 flex items-center gap-2.5 rounded-xl px-2 py-1 text-lg font-extrabold tracking-tight text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>Toeic<span className="text-brand-600">Pulse</span></span>
        </Link>

        {links}

        <div className="mt-auto space-y-3 border-t border-slate-100 pt-4">
          <div className="rounded-xl bg-brand-50/70 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-slate-900">{user?.fullName}</div>
                <div className="truncate text-xs text-slate-500">{user?.email}</div>
              </div>
              <span className={cn("badge shrink-0", user?.tier === "PRO" ? "bg-accent-100 text-accent-700" : "bg-slate-200 text-slate-700")}>
                {user?.tier}
              </span>
            </div>
            {user && (
              <div className="mt-2.5 flex items-center gap-1.5 border-t border-brand-100 pt-2 text-xs font-semibold text-brand-800">
                <Flame className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" />
                <span className="font-mono tabular-nums">{user.streakDays}</span> ngày liên tiếp
              </div>
            )}
          </div>
          <button onClick={doLogout} className="btn-ghost w-full justify-start text-slate-600 hover:text-rose-700">
            <LogOut className="h-4 w-4" aria-hidden="true" /> Đăng xuất
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2 font-extrabold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>Toeic<span className="text-brand-600">Pulse</span></span>
          </Link>
          <button
            onClick={() => setOpen(!open)}
            aria-label={open ? "Đóng menu" : "Mở menu"}
            aria-expanded={open}
            className="cursor-pointer rounded-xl p-2 text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </header>
        {open && (
          <div className="border-b border-slate-200 bg-white p-4 shadow-md lg:hidden">
            {links}
            <button onClick={doLogout} className="btn-ghost mt-3 w-full justify-start text-rose-700">
              <LogOut className="h-4 w-4" aria-hidden="true" /> Đăng xuất
            </button>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
