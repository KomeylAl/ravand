"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function ProjectTabs({ projectId, tabs }: { projectId: string; tabs: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <div className="scrollbar-thin -mx-1 flex gap-1 overflow-x-auto border-b border-border px-1">
      {tabs.map((tab) => {
        const href = tab.href ? `/projects/${projectId}${tab.href}` : `/projects/${projectId}`;
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "shrink-0 border-b-2 px-3 py-2.5 text-[12.5px] font-medium transition-colors",
              active
                ? "border-primary text-primary"
                : "border-transparent text-muted hover:border-border-strong hover:text-foreground",
            )}
            aria-current={active ? "page" : undefined}
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
