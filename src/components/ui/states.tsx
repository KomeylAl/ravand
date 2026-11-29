import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse-soft rounded-md bg-surface-3", className)}
      aria-hidden
      {...props}
    />
  );
}

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn("h-3.5", i === lines - 1 ? "w-2/3" : "w-full")} />
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  actionHref,
  secondary,
  className,
  compact,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  actionHref?: string;
  secondary?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "bg-dots flex flex-col items-center justify-center rounded-lg border border-dashed border-border-strong px-6 text-center",
        compact ? "py-8" : "py-14",
        className,
      )}
    >
      {icon ? (
        <div className="mb-4 grid size-12 place-items-center rounded-xl border border-border bg-surface text-primary shadow-xs [&_svg]:size-5.5">
          {icon}
        </div>
      ) : null}
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-[13px] leading-6 text-muted">{description}</p>
      ) : null}
      {action || actionHref || secondary ? (
        <div className="mt-5 flex items-center gap-2">
          {actionHref ? (
            <Button asChild size="sm">
              <Link href={actionHref}>{action ?? "شروع کنید"}</Link>
            </Button>
          ) : (
            action
          )}
          {secondary}
        </div>
      ) : null}
    </div>
  );
}

export function ErrorState({
  title = "مشکلی پیش آمد",
  description = "بارگذاری این بخش انجام نشد. یک‌بار دیگر تلاش کنید.",
  onRetry,
  className,
}: {
  title?: string;
  description?: string;
  onRetry?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-danger/20 bg-danger-soft/40 px-6 py-10 text-center",
        className,
      )}
    >
      <div className="mb-3 grid size-11 place-items-center rounded-xl bg-danger-soft text-danger">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 8v5M12 16.5v.5" />
          <path d="M10.3 3.9 2.7 17a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
        </svg>
      </div>
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-[13px] leading-6 text-muted">{description}</p>
      {onRetry ? <div className="mt-4">{onRetry}</div> : null}
    </div>
  );
}

export function PermissionDenied({
  message = "برای مشاهده این بخش دسترسی ندارید. در صورت نیاز از مدیر سازمان بخواهید دسترسی شما را تغییر دهد.",
}: {
  message?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-border bg-surface px-6 py-16 text-center">
      <div className="mb-4 grid size-12 place-items-center rounded-xl bg-surface-3 text-muted">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="4" y="10" width="16" height="11" rx="2" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
      </div>
      <h2 className="text-base font-semibold">دسترسی محدود</h2>
      <p className="mt-2 max-w-md text-[13px] leading-6 text-muted">{message}</p>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-4 w-80" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 lg:col-span-2" />
        <Skeleton className="h-72" />
      </div>
    </div>
  );
}
