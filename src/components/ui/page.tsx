import * as React from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export function Breadcrumbs({
  items,
}: {
  items: { label: string; href?: string }[];
}) {
  return (
    <nav aria-label="مسیر" className="mb-2 flex flex-wrap items-center gap-1 text-[12px] text-muted">
      {items.map((item, index) => (
        <React.Fragment key={`${item.label}-${index}`}>
          {index > 0 ? <ChevronLeft className="size-3.5 text-muted/60" aria-hidden /> : null}
          {item.href ? (
            <Link href={item.href} className="transition-colors hover:text-foreground">
              {item.label}
            </Link>
          ) : (
            <span className="text-foreground-soft">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

export function PageHeader({
  title,
  description,
  actions,
  breadcrumbs,
  meta,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  breadcrumbs?: { label: string; href?: string }[];
  meta?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6", className)}>
      {breadcrumbs ? <Breadcrumbs items={breadcrumbs} /> : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] font-bold leading-8 tracking-tight text-foreground">{title}</h1>
            {meta}
          </div>
          {description ? (
            <p className="mt-1 max-w-2xl text-[13px] leading-6 text-muted">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "neutral",
  href,
  footer,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "neutral" | "primary" | "success" | "warning" | "danger" | "info";
  href?: string;
  footer?: React.ReactNode;
}) {
  const tones = {
    neutral: "text-muted bg-surface-3",
    primary: "text-primary-strong bg-primary-soft",
    success: "text-success bg-success-soft",
    warning: "text-warning bg-warning-soft",
    danger: "text-danger bg-danger-soft",
    info: "text-info bg-info-soft",
  } as const;

  const content = (
    <div className="group flex h-full flex-col justify-between gap-3 rounded-lg border border-border bg-surface p-4 shadow-xs transition-colors hover:border-border-strong">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[12px] font-medium text-muted">{label}</span>
        {icon ? (
          <span className={cn("grid size-8 place-items-center rounded-md [&_svg]:size-4", tones[tone])}>
            {icon}
          </span>
        ) : null}
      </div>
      <div>
        <div className="tnum text-[22px] font-bold leading-8 text-foreground">{value}</div>
        {hint ? <div className="mt-0.5 text-[11.5px] text-muted">{hint}</div> : null}
        {footer}
      </div>
    </div>
  );

  return href ? (
    <Link href={href} className="block h-full focus-visible:outline-none">
      {content}
    </Link>
  ) : (
    content
  );
}
