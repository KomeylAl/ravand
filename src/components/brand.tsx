import Link from "next/link";
import { cn } from "@/lib/utils";

export function RavandMark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden
      className={className}
    >
      <defs>
        <linearGradient id="ravand-mark" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
      </defs>
      <path
        d="M16 2.5 22.1 9.9 29.5 16 22.1 22.1 16 29.5 9.9 22.1 2.5 16 9.9 9.9 16 2.5Z"
        stroke="url(#ravand-mark)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M16 8.2 19.6 12.4 23.8 16 19.6 19.6 16 23.8 12.4 19.6 8.2 16 12.4 12.4 16 8.2Z"
        fill="url(#ravand-mark)"
        fillOpacity="0.95"
      />
      <circle cx="16" cy="16" r="2.1" fill="var(--background)" />
    </svg>
  );
}

export function Brand({
  className,
  href = "/",
  compact = false,
  inverted = false,
}: {
  className?: string;
  href?: string;
  compact?: boolean;
  inverted?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="روند"
    >
      <RavandMark size={compact ? 24 : 30} />
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span
            className={cn(
              "text-[17px] font-extrabold tracking-tight",
              inverted ? "text-white" : "text-foreground",
            )}
          >
            روند
          </span>
          <span
            className={cn(
              "mt-1 text-[9.5px] font-medium tracking-[0.14em]",
              inverted ? "text-white/50" : "text-muted",
            )}
          >
            RAVAND
          </span>
        </span>
      ) : null}
    </Link>
  );
}