import * as React from "react";
import { cn } from "@/lib/utils";

const toneBg: Record<string, string> = {
  primary: "bg-primary",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  neutral: "bg-muted",
};

export function Progress({
  value,
  tone = "primary",
  className,
  label,
  showValue = false,
}: {
  value: number;
  tone?: "primary" | "success" | "warning" | "danger" | "info" | "neutral";
  className?: string;
  label?: string;
  showValue?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "پیشرفت"}
      >
        <div
          className={cn("h-full rounded-full transition-[width] duration-500", toneBg[tone])}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showValue ? <span className="tnum w-8 shrink-0 text-end text-[11px] text-muted">{pct}٪</span> : null}
    </div>
  );
}

export function ProgressRing({
  value,
  size = 64,
  stroke = 6,
  tone = "var(--primary)",
  children,
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: string;
  children?: React.ReactNode;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, value));
  const radius = (size - stroke) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (pct / 100) * circumference;
  return (
    <div
      className="relative inline-grid place-items-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label ?? `پیشرفت ${Math.round(pct)} درصد`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-3)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.6s cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}
