"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard, Library, Compass, Zap, BookX, Layers, LineChart, Settings, LogOut, Menu, X, Activity,
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/exams", label: "Kho đề", icon: Library },
  { href: "/placement", label: "Placement 15p", icon: Compass },
  { href: "/daily-sprint", label: "Daily Sprint", icon: Zap },
  { href: "/mistakes", label: "Sổ lỗi sai", icon: BookX },
  { href: "/flashcards", label: "Flashcard SRS", icon: Layers },
  { href: "/analytics", label: "Phân tích & Pace", icon: LineChart },
];
const PUBLIC = ["/", "/login", "/register"];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const qc = useQueryClient();
  const { user, accessToken, hydrated, logout } = useAuthStore();
  const [open, setOpen] = useState(false);
  const isPublic = PUBLIC.includes(pathname);
  const focus = pathname.startsWith("/exam/");

  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (hydrated && !accessToken && !isPublic) router.replace("/login");
  }, [hydrated, accessToken, isPublic, router]);
  useEffect(() => {
    if (hydrated && accessToken && (pathname === "/login" || pathname === "/register")) router.replace("/dashboard");
  }, [hydrated, accessToken, pathname, router]);
  useEffect(() => { void useAuthStore.persist.rehydrate(); }, []);

  if (isPublic) return <>{children}</>;
  if (!hydrated || !accessToken) {
    return <div className="flex min-h-screen items-center justify-center text-slate-500">Đang tải…</div>;
  }
  if (focus) return <>{children}</>;

  const items = user?.role === "ADMIN" ? [...NAV, { href: "/admin/exams", label: "Admin CMS", icon: Settings }] : NAV;
  const doLogout = () => { logout(); qc.clear(); router.replace("/"); };

  const links = (
    <nav className="flex flex-col gap-1">
      {items.map((it) => {
        const active = pathname === it.href || pathname.startsWith(it.href + "/");
        return (
          <Link key={it.href} href={it.href}
            className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100")}>
            <it.icon className="h-5 w-5" /> {it.label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-4 lg:flex">
        <Link href="/dashboard" className="mb-6 flex items-center gap-2 px-2 text-lg font-extrabold text-brand-700">
          <Activity className="h-6 w-6 text-teal-500" /> ToeicPulse
        </Link>
        {links}
        <div className="mt-auto border-t border-slate-100 pt-4">
          <div className="mb-2 px-2 text-sm">
            <div className="truncate font-semibold text-slate-800">{user?.fullName}</div>
            <div className="truncate text-xs text-slate-500">{user?.email} · {user?.tier}</div>
          </div>
          <button onClick={doLogout} className="btn-ghost w-full justify-start"><LogOut className="h-4 w-4" /> Đăng xuất</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/dashboard" className="flex items-center gap-2 font-extrabold text-brand-700">
            <Activity className="h-5 w-5 text-teal-500" /> ToeicPulse
          </Link>
          <button onClick={() => setOpen(!open)} aria-label="Menu" className="rounded-lg p-2 hover:bg-slate-100">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </header>
        {open && (
          <div className="border-b border-slate-200 bg-white p-3 lg:hidden">
            {links}
            <button onClick={doLogout} className="btn-ghost mt-2 w-full justify-start"><LogOut className="h-4 w-4" /> Đăng xuất</button>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
