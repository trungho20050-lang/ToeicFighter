import clsx, { type ClassValue } from "clsx";

export const cn = (...a: ClassValue[]) => clsx(a);

export function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = String(m).padStart(2, "0");
  const rr = String(r).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${rr}` : `${mm}:${rr}`;
}

export function fmtDate(d: string | null | undefined): string {
  if (!d) return "—";
  const x = new Date(d);
  return isNaN(x.getTime()) ? "—" : x.toLocaleDateString("vi-VN");
}

export const LETTERS = ["A", "B", "C", "D"];

export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "Đã xảy ra lỗi";
}

export const LISTENING_PARTS = [1, 2, 3, 4];
export const GROUPED_PARTS = [3, 4, 6, 7];
