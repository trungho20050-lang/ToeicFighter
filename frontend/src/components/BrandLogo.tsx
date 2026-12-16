import { cn } from "@/lib/utils";

type BrandLogoProps = {
  variant?: "full" | "icon";
  theme?: "light" | "dark";
  size?: "sm" | "md" | "lg";
  className?: string;
};

const ICON_SIZES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "h-7 w-7",
  md: "h-9 w-9",
  lg: "h-11 w-11",
};

const TEXT_SIZES: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "text-base",
  md: "text-lg",
  lg: "text-xl",
};

export function BrandMark({
  theme = "light",
  size = "md",
  className,
}: Pick<BrandLogoProps, "theme" | "size" | "className">) {
  const isDark = theme === "dark";
  const boxFill = isDark ? "#FFFFFF" : "#0D9488";
  const strokeColor = isDark ? "#0D9488" : "#FFFFFF";

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("shrink-0 select-none", ICON_SIZES[size], className)}
    >
      <rect x="2" y="2" width="60" height="60" rx="16" fill={boxFill} />
      <path
        d="M16 44V22C16 20.343 17.343 19 19 19H28.5C30.433 19 32 20.567 32 22.5V44"
        stroke={strokeColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M48 44V22C48 20.343 46.657 19 45 19H35.5C33.567 19 32 20.567 32 22.5V44"
        stroke={strokeColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 34H22L26.5 24.5L32.5 39L37.5 29.5L40.5 34H52"
        stroke={strokeColor}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48" cy="14" r="5" fill="#EA580C" />
    </svg>
  );
}

export function BrandLogo({
  variant = "full",
  theme = "light",
  size = "md",
  className,
}: BrandLogoProps) {
  const isDark = theme === "dark";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-2.5 select-none",
        variant === "full" && size === "sm" && "min-w-[120px]",
        className,
      )}
    >
      <BrandMark theme={theme} size={size} />
      {variant === "full" && (
        <span
          translate="no"
          className={cn(
            "font-display font-bold tracking-tight leading-none",
            TEXT_SIZES[size],
            isDark ? "text-white" : "text-slate-900",
          )}
        >
          Toeic
          <span className={isDark ? "text-teal-300" : "text-brand-600"}>Pulse</span>
        </span>
      )}
    </span>
  );
}
