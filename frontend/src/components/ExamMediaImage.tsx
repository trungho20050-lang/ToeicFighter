"use client";
import { useEffect, useState } from "react";
import { ImageOff, Maximize2, X } from "lucide-react";
import { mediaUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

interface ExamMediaImageProps {
  imageUrl?: string | null;
  imageUrls?: string[] | null;
  partNumber?: number;
  alt?: string;
  compact?: boolean;
  className?: string;
}

function isSvgPath(url: string): boolean {
  return /\.svg($|\?)/i.test(url.trim());
}

export function ExamMediaImage({
  imageUrl,
  imageUrls,
  partNumber,
  alt = "Hình ảnh tài liệu TOEIC",
  compact = false,
  className,
}: ExamMediaImageProps) {
  const [zoomSrc, setZoomSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!zoomSrc) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomSrc(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomSrc]);

  const rawList: string[] = [];
  if (Array.isArray(imageUrls)) {
    for (const u of imageUrls) {
      if (typeof u === "string" && u.trim()) rawList.push(u.trim());
    }
  }
  if (imageUrl && imageUrl.trim() && !rawList.includes(imageUrl.trim())) {
    rawList.unshift(imageUrl.trim());
  }

  // Reading parts (Part 5-7) must ONLY use real raster images added by the owner, never auto-generated SVGs.
  const isReading = typeof partNumber === "number" && partNumber >= 5;
  const filtered = isReading ? rawList.filter((u) => !isSvgPath(u)) : rawList;

  if (filtered.length === 0) return null;

  return (
    <>
      <div className={cn("space-y-3", className)}>
        {filtered.map((raw, idx) => {
          const resolved = mediaUrl(raw) ?? "";
          if (!resolved) return null;
          if (failed[raw]) {
            return (
              <div
                key={raw}
                className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-xs text-slate-600"
              >
                <ImageOff className="h-6 w-6 text-slate-400" aria-hidden="true" />
                <div className="font-semibold text-slate-800">Chưa tìm thấy tệp ảnh thật tại đường dẫn cấu hình</div>
                <code className="rounded bg-white px-2 py-1 font-mono text-[11px] text-brand-700 border border-slate-200">
                  frontend/public{raw.startsWith("/") ? raw : `/media/${raw}`}
                </code>
                <span className="text-[11px] text-slate-500">
                  Vui lòng đặt file ảnh thật (.jpg, .png, .webp) vào đúng thư mục trên.
                </span>
              </div>
            );
          }

          return (
            <div key={raw} className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolved}
                alt={filtered.length > 1 ? `${alt} (${idx + 1}/${filtered.length})` : alt}
                onError={() => setFailed((m) => ({ ...m, [raw]: true }))}
                onClick={() => setZoomSrc(resolved)}
                className={cn(
                  "mx-auto w-full cursor-zoom-in object-contain",
                  compact ? "max-h-72" : "max-h-[520px]",
                )}
              />
              <button
                type="button"
                onClick={() => setZoomSrc(resolved)}
                aria-label="Phóng to hình ảnh"
                className="absolute right-2.5 top-2.5 inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-900/75 px-2.5 py-1 text-[11px] font-semibold text-white opacity-90 shadow-sm transition hover:bg-slate-900"
              >
                <Maximize2 className="h-3 w-3" aria-hidden="true" /> Phóng to
              </button>
            </div>
          );
        })}
      </div>

      {zoomSrc && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh phóng to"
          onClick={() => setZoomSrc(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] max-w-5xl overflow-auto rounded-2xl bg-white p-2 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setZoomSrc(null)}
              aria-label="Đóng ảnh phóng to"
              className="absolute right-3 top-3 z-10 cursor-pointer rounded-full bg-slate-900/80 p-2 text-white hover:bg-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoomSrc} alt={alt} className="max-h-[86vh] w-auto rounded-xl object-contain" />
          </div>
        </div>
      )}
    </>
  );
}
