"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  LayoutDashboard, Library, Compass, Zap, Layers, LineChart, Settings, Users, UserCog, LogOut, Menu, X, Flame, Gauge, BookOpen, MessageSquareText, ChevronRight, Crown, Gamepad2,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ToeicChatWidget } from "@/components/ToeicChatWidget";
import { useAuthStore } from "@/stores/authStore";
import { useChatStore } from "@/stores/chatStore";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import type { User } from "@/types/toeic";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const BASE_GROUPS: NavGroup[] = [
  {
    title: "Tổng quan",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/daily-sprint", label: "Daily Sprint", icon: Zap },
      { href: "/pricing", label: "Gói PRO", icon: Crown },
    ],
  },
  {
    title: "Luyện thi",
    items: [
      { href: "/quick-test", label: "ĐGNL (Đánh giá năng lực)", icon: Gauge },
      { href: "/exams", label: "Kho đề thi", icon: Library },
      { href: "/placement", label: "Placement 15p", icon: Compass },
    ],
  },
  {
    title: "Học tập",
    items: [
      { href: "/vocabulary", label: "Từ vựng", icon: BookOpen },
      { href: "/flashcards", label: "Flashcard", icon: Layers },
      { href: "/analytics", label: "Phân tích", icon: LineChart },
    ],
  },
  {
    title: "Tiện ích",
    items: [
      { href: "/minigames", label: "Giải trí", icon: Gamepad2 },
    ],
  },
];

const PUBLIC = ["/", "/login", "/register", "/logout", "/auth/callback", "/auth/verify-email"];
const PUBLIC_OR_AUTH = ["/quick-test", "/vocabulary", "/pricing", "/minigames"];
const HIDE_CHAT_ROUTES = [
  "/login",
  "/register",
  "/logout",
  "/auth/callback",
  "/auth/verify-email",
  "/auth/complete-profile",
  "/quick-test",
  "/placement",
];

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || "U").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, accessToken, hydrated, setUser } = useAuthStore();
  const setOpenChat = useChatStore((s) => s.setOpen);
  const [open, setOpen] = useState(false);

  const meQ = useQuery({
    queryKey: ["me"],
    queryFn: () => api.get<User>("/users/me"),
    enabled: !!accessToken,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    if (meQ.data) setUser(meQ.data);
  }, [meQ.data, setUser]);

  const isPublic = PUBLIC.includes(pathname);
  const isFlexible = PUBLIC_OR_AUTH.includes(pathname);
  const focus = pathname.startsWith("/exam/");
  const hideChat = focus || HIDE_CHAT_ROUTES.includes(pathname);

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (hydrated && !accessToken && !isPublic && !isFlexible) router.replace("/login");
  }, [hydrated, accessToken, isPublic, isFlexible, router]);
  useEffect(() => {
    if (
      hydrated &&
      accessToken &&
      user &&
      user.authProvider === "GOOGLE" &&
      user.profileCompleted === false &&
      user.role !== "ADMIN" &&
      pathname !== "/auth/complete-profile" &&
      pathname !== "/logout"
    ) {
      const nextQuery = pathname.startsWith("/") ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/auth/complete-profile${nextQuery}`);
    }
  }, [hydrated, accessToken, user, pathname, router]);
  useEffect(() => {
    if (hydrated && accessToken && (pathname === "/login" || pathname === "/register")) router.replace("/dashboard");
  }, [hydrated, accessToken, pathname, router]);
  useEffect(() => { void useAuthStore.persist.rehydrate(); }, []);

  const groups = useMemo<NavGroup[]>(() => {
    if (user?.role !== "ADMIN") return BASE_GROUPS;
    return [
      ...BASE_GROUPS,
      {
        title: "Quản trị",
        items: [
          { href: "/admin/users", label: "Quản lý User", icon: UserCog },
          { href: "/admin/leads", label: "Khách hàng", icon: Users },
          { href: "/admin/exams", label: "Admin CMS", icon: Settings },
        ],
      },
    ];
  }, [user?.role]);

  const activeCrumb = useMemo(() => {
    for (const grp of groups) {
      for (const it of grp.items) {
        if (pathname === it.href || pathname.startsWith(it.href + "/")) {
          return { group: grp.title, label: it.label };
        }
      }
    }
    if (pathname.startsWith("/review/")) {
      return { group: "Luyện thi & Đánh giá", label: "Chữa chi tiết bài thi" };
    }
    return { group: "ToeicPulse", label: "Không gian học tập" };
  }, [groups, pathname]);

  if (isPublic) {
    return (
      <>
        {children}
        {!hideChat && <ToeicChatWidget />}
      </>
    );
  }

  if (!hydrated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--color-canvas)] text-sm font-medium text-slate-500">
        <BrandLogo variant="full" theme="light" size="md" />
        <span>Đang khởi tạo phiên học…</span>
      </div>
    );
  }

  if (!accessToken && isFlexible) {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--color-canvas)]">
        <SiteHeader />
        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>
        <SiteFooter variant="full" />
        {!hideChat && <ToeicChatWidget />}
      </div>
    );
  }

  if (!accessToken) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[var(--color-canvas)] text-sm font-medium text-slate-500">
        <BrandLogo variant="full" theme="light" size="md" />
        <span>Đang chuyển tới trang đăng nhập…</span>
      </div>
    );
  }

  if (focus || pathname === "/auth/complete-profile") return <>{children}</>;

  const doLogout = () => {
    setOpen(false);
    router.push("/logout");
  };

  const renderNavGroups = (ariaLabel: string) => (
    <nav aria-label={ariaLabel} className="space-y-3.5">
      {groups.map((grp) => (
        <div key={grp.title}>
          <div className="mb-1 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {grp.title}
          </div>
          <div className="flex flex-col gap-0.5">
            {grp.items.map((it) => {
              const active = pathname === it.href || pathname.startsWith(it.href + "/");
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  title={it.label}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex min-h-[34px] items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                    active
                      ? "bg-brand-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-brand-50/80 hover:text-brand-800",
                  )}
                >
                  <it.icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors duration-150",
                      active ? "text-brand-100" : "text-slate-400 group-hover:text-brand-600",
                    )}
                    aria-hidden="true"
                  />
                  <span className="truncate">{it.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const userSummaryCard = (
    <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-2.5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-extrabold text-white">
          {getInitials(user?.fullName, user?.email)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold text-slate-900">{user?.fullName}</div>
          <div className="truncate text-xs text-slate-500">{user?.email}</div>
        </div>
        <span className={cn("badge shrink-0", user?.tier === "PRO" ? "bg-accent-100 text-accent-700" : "bg-white text-slate-700 border border-slate-200")}>
          {user?.tier}
        </span>
      </div>
      {user && (
        <div
          className={cn(
            "mt-2.5 flex items-center justify-between gap-2 whitespace-nowrap border-t pt-2 text-xs font-semibold",
            user.studiedToday
              ? "border-brand-100 text-brand-800"
              : user.streakAtRisk
                ? "border-amber-200 text-amber-800"
                : "border-brand-100 text-slate-600",
          )}
        >
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Flame
              className={cn("h-3.5 w-3.5 shrink-0", user.studiedToday ? "text-accent-600" : user.streakAtRisk ? "text-amber-600" : "text-slate-400")}
              aria-hidden="true"
            />
            <span className="font-mono tabular-nums">{user.streakDays}</span> ngày
            {user.studiedToday ? (
              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                Đã giữ
              </span>
            ) : user.streakAtRisk ? (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                Cần học
              </span>
            ) : null}
          </span>
          {user.targetScore && (
            <span
              title={`Mục tiêu ${user.targetScore} điểm`}
              className="shrink-0 whitespace-nowrap font-mono text-[11px] text-slate-500"
            >
              MT {user.targetScore}
            </span>
          )}
        </div>
      )}
      {user && user.tier !== "PRO" && user.role !== "ADMIN" && (
        <Link
          href="/pricing"
          className="mt-2.5 flex items-center justify-between rounded-lg bg-gradient-to-r from-accent-500 to-accent-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95"
        >
          <span className="inline-flex items-center gap-1.5">
            <Crown className="h-3.5 w-3.5" aria-hidden="true" /> Nâng cấp PRO
          </span>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main-content" className="skip-link">
        Bỏ qua đến nội dung chính
      </a>

      {/* Compact Desktop Sidebar with Inner Scrollable Menu */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200/80 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:overflow-hidden">
        <div className="shrink-0 border-b border-slate-100 px-3.5 py-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-xl px-1.5 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <BrandLogo variant="full" theme="light" size="md" />
          </Link>
        </div>

        <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-2.5 py-2.5">
          {renderNavGroups("Điều hướng chính")}
        </div>

        <div className="shrink-0 space-y-2 border-t border-slate-100 bg-slate-50/50 px-3 py-2.5">
          {userSummaryCard}
          <button
            type="button"
            onClick={doLogout}
            className="btn-ghost w-full justify-start py-1.5 text-xs text-slate-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" /> Đăng xuất
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop Context Topbar */}
        <header className="sticky top-0 z-20 hidden h-14 items-center justify-between border-b border-slate-200/80 bg-white/90 px-6 backdrop-blur-md lg:flex lg:px-8">
          <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-slate-500">
            <span className="truncate">{activeCrumb.group}</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate font-display text-sm font-bold text-slate-900">{activeCrumb.label}</span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {user && (
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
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
                <span className="font-mono tabular-nums">{user.streakDays}</span> ngày
              </span>
            )}
            <Link
              href="/quick-test"
              title="ĐGNL (Đánh giá năng lực)"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-300 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <Gauge className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" /> ĐGNL
            </Link>
            <button
              type="button"
              onClick={() => setOpenChat(true)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 transition-colors hover:bg-brand-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" /> Hỏi AI
            </button>
          </div>
        </header>

        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md lg:hidden">
          <Link href="/dashboard" className="inline-flex items-center rounded-xl py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
            <BrandLogo variant="full" theme="light" size="sm" />
          </Link>

          <div className="flex items-center gap-2">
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
              >
                <Flame
                  className={cn("h-3.5 w-3.5", user.studiedToday ? "text-accent-600" : user.streakAtRisk ? "text-amber-600" : "text-slate-400")}
                  aria-hidden="true"
                />
                <span className="font-mono tabular-nums">{user.streakDays}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Đóng menu" : "Mở menu"}
              aria-expanded={open}
              aria-controls="app-mobile-drawer"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </header>

        {/* Mobile Slide-Over Drawer */}
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div
              onClick={() => setOpen(false)}
              aria-hidden="true"
              className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            />
            <div
              id="app-mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu điều hướng học tập"
              className="fixed inset-y-0 left-0 flex w-[min(300px,84vw)] flex-col bg-white p-4 shadow-2xl overscroll-contain"
            >
              <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3">
                <Link href="/dashboard" onClick={() => setOpen(false)} className="inline-flex items-center">
                  <BrandLogo variant="full" theme="light" size="sm" />
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng menu"
                  className="inline-flex min-h-[40px] min-w-[40px] cursor-pointer items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto pr-1">{renderNavGroups("Điều hướng di động")}</div>

              <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4">
                {userSummaryCard}
                <button
                  type="button"
                  onClick={doLogout}
                  className="btn-ghost w-full justify-start text-rose-700 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" /> Đăng xuất
                </button>
              </div>
            </div>
          </div>
        )}

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>

        <SiteFooter variant="compact" />
      </div>

      {!hideChat && <ToeicChatWidget />}
    </div>
  );
}
