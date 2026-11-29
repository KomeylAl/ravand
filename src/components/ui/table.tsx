import * as React from "react";
import { cn } from "@/lib/utils";

export function TableWrap({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("scrollbar-thin overflow-x-auto rounded-lg border border-border bg-surface", className)}
      {...props}
    />
  );
}

export function Table({ className, ...props }: React.TableHTMLAttributes<HTMLTableElement>) {
  return <table className={cn("w-full border-collapse text-start text-[13px]", className)} {...props} />;
}

export function THead({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn("bg-surface-2 text-[11px] font-medium uppercase tracking-wide text-muted", className)}
      {...props}
    />
  );
}

export function TBody({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn("divide-y divide-border", className)} {...props} />;
}

export function TR({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn("transition-colors hover:bg-surface-2/70", className)} {...props} />;
}

export function TH({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn("whitespace-nowrap px-4 py-2.5 text-start font-medium", className)}
      {...props}
    />
  );
}

export function TD({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn("px-4 py-3 align-middle", className)} {...props} />;
}

export function Pagination({
  page,
  pageCount,
  baseHref,
  className,
}: {
  page: number;
  pageCount: number;
  baseHref: (page: number) => string;
  className?: string;
}) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1,
  );
  return (
    <nav className={cn("flex items-center justify-center gap-1", className)} aria-label="صفحه‌بندی">
      {pages.map((p, index) => (
        <React.Fragment key={p}>
          {index > 0 && pages[index - 1] !== p - 1 ? (
            <span className="px-1 text-muted">…</span>
          ) : null}
          <a
            href={baseHref(p)}
            aria-current={p === page ? "page" : undefined}
            className={cn(
              "grid size-8 place-items-center rounded-md text-[12px] transition-colors",
              p === page
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-surface text-muted hover:text-foreground",
            )}
          >
            {p.toLocaleString("fa-IR")}
          </a>
        </React.Fragment>
      ))}
    </nav>
  );
}
