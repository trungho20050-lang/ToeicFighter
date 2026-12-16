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

const FULL_HEIGHTS: Record<NonNullable<BrandLogoProps["size"]>, string> = {
  sm: "h-7",
  md: "h-9",
  lg: "h-11",
};

export function BrandMark({
  theme = "light",
  size = "md",
  className,
}: Pick<BrandLogoProps, "theme" | "size" | "className">) {
  const isDark = theme === "dark";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center select-none",
        ICON_SIZES[size],
        isDark && "rounded-xl bg-white/95 p-1 shadow-sm",
        className,
      )}
    >
      <img
        src="/brand/logo-mark.png"
        alt=""
        aria-hidden="true"
        width={512}
        height={512}
        className="h-full w-full object-contain"
      />
    </span>
  );
}

export function BrandLogo({
  variant = "full",
  theme = "light",
  size = "md",
  className,
}: BrandLogoProps) {
  if (variant === "icon") {
    return <BrandMark theme={theme} size={size} className={className} />;
  }

  return (
    <img
      src={theme === "dark" ? "/brand/logo-full-dark.png" : "/brand/logo-full.png"}
      alt="ToeicPulse"
      width={825}
      height={240}
      className={cn(
        "w-auto shrink-0 select-none object-contain",
        FULL_HEIGHTS[size],
        className,
      )}
    />
  );
}
