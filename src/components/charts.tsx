import * as React from "react";
import { cn } from "@/lib/utils";
import { faNum } from "@/lib/jalali";

export function DonutChart({
  segments,
  size = 156,
  thickness = 16,
  centerLabel,
  centerValue,
  ariaLabel,
}: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
  ariaLabel?: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const visible = segments.filter((s) => s.value > 0);

  return (
    <div className="flex flex-wrap items-center gap-5" role="img" aria-label={ariaLabel ?? "نمودار حلقه‌ای"}>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--surface-3)"
            strokeWidth={thickness}
          />
          {total > 0
            ? visible.map((segment) => {
                const length = (segment.value / total) * circumference;
                const dash = `${length} ${circumference - length}`;
                const element = (
                  <circle
                    key={segment.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={segment.color}
                    strokeWidth={thickness}
                    strokeDasharray={dash}
                    strokeDashoffset={-offset}
                    strokeLinecap="butt"
                  />
                );
                offset += length;
                return element;
              })
            : null}
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="tnum text-xl font-bold leading-6">{centerValue ?? faNum(total)}</div>
            {centerLabel ? <div className="mt-0.5 text-[10.5px] text-muted">{centerLabel}</div> : null}
          </div>
        </div>
      </div>
      <ul className="min-w-32 flex-1 space-y-1.5">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center justify-between gap-3 text-[12px]">
            <span className="flex items-center gap-2 text-muted">
              <span className="size-2 rounded-full" style={{ backgroundColor: segment.color }} aria-hidden />
              {segment.label}
            </span>
            <span className="tnum font-medium text-foreground">{faNum(segment.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HorizontalBars({
  items,
  className,
  valueFormatter = (value: number) => faNum(value),
}: {
  items: { label: string; value: number; color?: string; hint?: string }[];
  className?: string;
  valueFormatter?: (value: number) => string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={cn("space-y-3", className)}>
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-1.5 flex items-center justify-between gap-2 text-[12px]">
            <span className="flex min-w-0 items-center gap-2">
              {item.color ? (
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} aria-hidden />
              ) : null}
              <span className="truncate text-foreground-soft">{item.label}</span>
            </span>
            <span className="tnum shrink-0 text-muted">{valueFormatter(item.value)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div
              className="h-full rounded-full"
              style={{ width: `${(item.value / max) * 100}%`, backgroundColor: item.color ?? "var(--primary)" }}
            />
          </div>
          {item.hint ? <div className="mt-1 text-[10.5px] text-muted">{item.hint}</div> : null}
        </li>
      ))}
    </ul>
  );
}

export function TrendBars({
  points,
  height = 120,
  ariaLabel,
}: {
  points: { label: string; value: number; highlight?: boolean }[];
  height?: number;
  ariaLabel?: string;
}) {
  const max = Math.max(1, ...points.map((p) => p.value));
  return (
    <div role="img" aria-label={ariaLabel ?? "نمودار ستونی"}>
      <div className="flex items-end gap-1.5" style={{ height }}>
        {points.map((point, index) => (
          <div key={`${point.label}-${index}`} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
            <span className="tnum hidden text-[10px] text-muted group-hover:block">{faNum(point.value)}</span>
            <div
              className={cn(
                "w-full rounded-t-[3px] transition-colors",
                point.highlight ? "bg-primary" : "bg-primary/25 group-hover:bg-primary/50",
              )}
              style={{ height: `${Math.max(3, (point.value / max) * 100)}%` }}
              title={`${point.label}: ${faNum(point.value)}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5">
        {points.map((point, index) => (
          <div key={`${point.label}-label-${index}`} className="flex-1 truncate text-center text-[9.5px] text-muted">
            {point.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function Sparkline({
  values,
  width = 120,
  height = 32,
  color = "var(--primary)",
  ariaLabel,
}: {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
  ariaLabel?: string;
}) {
  if (values.length < 2) return <div className="h-8" aria-hidden />;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const step = width / (values.length - 1);
  const points = values
    .map((value, index) => `${index * step},${height - ((value - min) / span) * (height - 4) - 2}`)
    .join(" ");
  return (
    <svg width={width} height={height} role="img" aria-label={ariaLabel ?? "روند"}>
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function BarPair({
  left,
  right,
}: {
  left: { label: string; value: number; color: string };
  right: { label: string; value: number; color: string };
}) {
  const total = Math.max(1, left.value + right.value);
  return (
    <div>
      <div className="flex h-2 overflow-hidden rounded-full bg-surface-3">
        <div style={{ width: `${(left.value / total) * 100}%`, backgroundColor: left.color }} />
        <div style={{ width: `${(right.value / total) * 100}%`, backgroundColor: right.color }} />
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-muted">
        <span>{left.label}: <b className="tnum text-foreground">{faNum(left.value)}</b></span>
        <span>{right.label}: <b className="tnum text-foreground">{faNum(right.value)}</b></span>
      </div>
    </div>
  );
}
