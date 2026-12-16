"use client";
import { useEffect, useState } from "react";
import { Pause, Play, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface AuthMascotAnimationProps {
  variant: "login" | "logout";
  caption?: string;
  subcaption?: string;
  className?: string;
}

export function AuthMascotAnimation({
  variant,
  caption,
  subcaption,
  className,
}: AuthMascotAnimationProps) {
  const [paused, setPaused] = useState(false);
  const [hop, setHop] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPaused(true);
    }
  }, []);

  const triggerHop = () => {
    setHop(true);
    setTimeout(() => setHop(false), 450);
  };

  const isLogout = variant === "logout";
  const defaultCaption = isLogout
    ? "Hẹn gặp lại bạn ở buổi học TOEIC tiếp theo!"
    : "Chào mừng trở lại cùng ToeicPulse!";
  const defaultSubcaption = isLogout
    ? "Chuỗi ngày học và điểm số của bạn đã được lưu an toàn."
    : "15 phút mỗi ngày — Xóa đúng điểm mù, bứt tốc điểm TOEIC 990.";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border shadow-card select-none",
        isLogout
          ? "border-amber-200/80 bg-gradient-to-br from-teal-50 via-white to-orange-50"
          : "border-white/20 bg-gradient-to-br from-teal-50 via-white to-brand-50",
        paused && "mascot-paused",
        className,
      )}
    >
      {/* Top Studio Bar: Official Logo + Motion Toggle */}
      <div className="relative z-10 flex items-center justify-between gap-2 px-4 pt-3.5">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1 shadow-sm backdrop-blur-sm">
          <img
            src="/brand/logo-full.png"
            alt="ToeicPulse"
            width={825}
            height={240}
            className="h-5 w-auto object-contain"
          />
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Phát hiệu ứng linh vật" : "Tạm dừng hiệu ứng linh vật"}
          title={paused ? "Phát animation" : "Tạm dừng animation"}
          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-slate-200/80 bg-white/90 text-slate-600 shadow-sm transition-colors hover:bg-white hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
      </div>

      {/* Cute 2.5D Chibi Mascot Stage */}
      <div
        role="button"
        tabIndex={0}
        onClick={triggerHop}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            triggerHop();
          }
        }}
        aria-label="Linh vật ToeicPulse — nhấn để tương tác"
        className="relative flex cursor-pointer flex-col items-center px-4 pb-4 pt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        {/* Background Soundwave Bars */}
        <div className="pointer-events-none absolute inset-x-8 bottom-16 flex items-end justify-between opacity-35" aria-hidden="true">
          <div className="flex items-end gap-1">
            <span className="animate-mascot-bar h-6 w-1.5 rounded-full bg-brand-400" style={{ animationDelay: "0ms" }} />
            <span className="animate-mascot-bar h-10 w-1.5 rounded-full bg-accent-400" style={{ animationDelay: "180ms" }} />
            <span className="animate-mascot-bar h-7 w-1.5 rounded-full bg-brand-500" style={{ animationDelay: "340ms" }} />
          </div>
          <div className="flex items-end gap-1">
            <span className="animate-mascot-bar h-7 w-1.5 rounded-full bg-brand-500" style={{ animationDelay: "260ms" }} />
            <span className="animate-mascot-bar h-11 w-1.5 rounded-full bg-accent-400" style={{ animationDelay: "90ms" }} />
            <span className="animate-mascot-bar h-5 w-1.5 rounded-full bg-brand-400" style={{ animationDelay: "420ms" }} />
          </div>
        </div>

        <div
          className={cn(
            "relative transition-transform duration-300 ease-out",
            hop ? "-translate-y-3 scale-105" : "translate-y-0 scale-100",
          )}
        >
          <svg
            viewBox="0 0 280 185"
            className="h-44 w-auto drop-shadow-sm sm:h-48"
            aria-hidden="true"
          >
            <defs>
              <radialGradient id="mascotBodyGrad" cx="42%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="68%" stopColor="#e6fbf8" />
                <stop offset="100%" stopColor="#bcebe4" />
              </radialGradient>
              <linearGradient id="headphoneGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffa726" />
                <stop offset="100%" stopColor="#f97316" />
              </linearGradient>
              <linearGradient id="boltGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
            </defs>

            {/* Floating Sparkles / Hearts */}
            <g className="animate-mascot-sparkle" style={{ animationDelay: "0ms" }}>
              {isLogout ? (
                <path
                  d="M46 58 C46 53 40 50 37 54 C34 50 28 53 28 58 C28 64 37 69 37 69 C37 69 46 64 46 58 Z"
                  fill="#fb923c"
                />
              ) : (
                <path d="M40 44 L43 52 L51 55 L43 58 L40 66 L37 58 L29 55 L37 52 Z" fill="#f59e0b" />
              )}
            </g>
            <g className="animate-mascot-sparkle" style={{ animationDelay: "700ms" }}>
              <path d="M236 38 L238.5 44 L244.5 46.5 L238.5 49 L236 55 L233.5 49 L227.5 46.5 L233.5 44 Z" fill="#0d9488" />
            </g>
            <g className="animate-mascot-sparkle" style={{ animationDelay: "1200ms" }}>
              <circle cx="222" cy="76" r="4" fill="#fbbf24" />
            </g>

            {/* Soft Ground Shadow */}
            <ellipse cx="140" cy="171" rx="54" ry="8" fill="#0f766e" fillOpacity="0.12" />

            {/* Floating Chibi Character */}
            <g className="animate-mascot-bob">
              {/* Cute Little Feet */}
              <ellipse cx="118" cy="156" rx="14" ry="8" fill="#0f766e" />
              <ellipse cx="162" cy="156" rx="14" ry="8" fill="#0f766e" />

              {/* Headphone Top Arch */}
              <path
                d="M78 88 C78 36 202 36 202 88"
                fill="none"
                stroke="url(#headphoneGrad)"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M104 49 C126 41 154 41 176 49"
                fill="none"
                stroke="#fed7aa"
                strokeWidth="4"
                strokeLinecap="round"
                opacity="0.7"
              />

              {/* Chibi Round Body / Head */}
              <ellipse cx="140" cy="108" rx="54" ry="50" fill="url(#mascotBodyGrad)" stroke="#99f6e4" strokeWidth="2.5" />

              {/* Left Waving Arm */}
              <g className="animate-mascot-wave">
                <path
                  d="M90 112 C73 103 66 86 73 79 C80 73 89 82 94 98 Z"
                  fill="#e6fbf8"
                  stroke="#5eead4"
                  strokeWidth="2"
                />
                <circle cx="72" cy="80" r="7" fill="#ffffff" stroke="#5eead4" strokeWidth="2" />
              </g>

              {/* Right Arm Holding Mini Toeic Notebook */}
              <g>
                <ellipse cx="192" cy="118" rx="13" ry="9" transform="rotate(-18 192 118)" fill="#e6fbf8" stroke="#5eead4" strokeWidth="2" />
                <rect x="188" y="106" width="26" height="32" rx="5" fill="#0d9488" transform="rotate(8 201 122)" />
                <rect x="192" y="112" width="16" height="4" rx="2" fill="#ccfbf1" transform="rotate(8 201 122)" />
                <rect x="192" y="120" width="12" height="3" rx="1.5" fill="#5eead4" transform="rotate(8 201 122)" />
              </g>

              {/* Headphone Earcups + Lightning Bolt Badge */}
              <rect x="69" y="78" width="18" height="36" rx="9" fill="url(#headphoneGrad)" />
              <rect x="193" y="78" width="18" height="36" rx="9" fill="url(#headphoneGrad)" />
              <path d="M79 87 L74 97 L79 97 L76 106 L84 94 L79 94 Z" fill="url(#boltGrad)" />
              <path d="M203 87 L198 97 L203 97 L200 106 L208 94 L203 94 Z" fill="url(#boltGrad)" />

              {/* Rosy Cheeks */}
              <ellipse cx="110" cy="109" rx="8.5" ry="4.8" fill="#fda4af" fillOpacity="0.65" />
              <ellipse cx="170" cy="109" rx="8.5" ry="4.8" fill="#fda4af" fillOpacity="0.65" />

              {/* Eyes */}
              {isLogout ? (
                <g stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" fill="none">
                  <path d="M112 97 Q120 89 128 97" />
                  <path d="M152 97 Q160 89 168 97" />
                </g>
              ) : (
                <g className="animate-mascot-blink">
                  <circle cx="120" cy="96" r="8" fill="#0f172a" />
                  <circle cx="160" cy="96" r="8" fill="#0f172a" />
                  <circle cx="117.5" cy="93" r="2.7" fill="#ffffff" />
                  <circle cx="157.5" cy="93" r="2.7" fill="#ffffff" />
                  <circle cx="122.5" cy="99" r="1.3" fill="#ffffff" />
                  <circle cx="162.5" cy="99" r="1.3" fill="#ffffff" />
                </g>
              )}

              {/* Cute Smile */}
              <path
                d="M132 108 Q140 117 148 108"
                fill="none"
                stroke="#0f172a"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          </svg>
        </div>

        {/* Caption Banner */}
        <div className="mt-1 text-center">
          <div className="inline-flex items-center gap-1.5 font-display text-sm font-extrabold text-slate-900">
            <Sparkles className="h-3.5 w-3.5 text-accent-600" aria-hidden="true" />
            <span>{caption || defaultCaption}</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-600">{subcaption || defaultSubcaption}</p>
        </div>
      </div>
    </div>
  );
}
