"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  FolderKanban,
  FolderOpen,
  Inbox,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { RavandMark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/permissions";
import type { NavSection } from "@/lib/navigation";
import { logoutAction } from "@/server/actions/auth";
import { switchOrganizationAction } from "@/server/actions/organizations";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  checklist: ListChecks,
  inbox: Inbox,
  projects: FolderKanban,
  calendar: CalendarDays,
  teams: Users,
  clients: Building2,
  approvals: BadgeCheck,
  files: FolderOpen,
  reports: BarChart3,
  workload: Activity,
  ai: Sparkles,
  settings: Settings,
  audit: Search,
};

type Membership = { organizationId: string; name: string; role: keyof typeof ROLE_LABELS; demo: boolean };

export type ShellUser = { name: string; email: string; avatarColor: string };

export function AppShell({
  children,
  user,
  organization,
  memberships,
  sections,
  unread,
  canCreateProject,
  canInvite,
}: {
  children: React.ReactNode;
  user: ShellUser;
  organization: { id: string; name: string; role: keyof typeof ROLE_LABELS; demo: boolean };
  memberships: Membership[];
  sections: NavSection[];
  unread: number;
  canCreateProject: boolean;
  canInvite: boolean;
}) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);

  React.useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div className="flex min-h-dvh bg-canvas">
      <DesktopSidebar sections={sections} unread={unread} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          user={user}
          organization={organization}
          memberships={memberships}
          unread={unread}
          canCreateProject={canCreateProject}
          canInvite={canInvite}
          onMenu={() => setMobileOpen(true)}
          onSearch={() => setPaletteOpen(true)}
        />
        <main className="min-w-0 flex-1 pb-20 lg:pb-0">{children}</main>
        <MobileNav sections={sections} unread={unread} onMenu={() => setMobileOpen(true)} />
      </div>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="start" title="منوی اصلی" className="w-[min(88vw,300px)]">
          <div className="px-3 py-4">
            <SidebarContent sections={sections} unread={unread} onNavigate={() => setMobileOpen(false)} />
          </div>
        </SheetContent>
      </Sheet>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} sections={sections} canCreateProject={canCreateProject} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */

const SIDEBAR_KEY = "atrina-sidebar";
const sidebarListeners = new Set<() => void>();

function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  return () => {
    sidebarListeners.delete(listener);
  };
}

function getSidebarCollapsed() {
  return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
}

function setSidebarCollapsed(collapsed: boolean) {
  localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "expanded");
  for (const listener of sidebarListeners) listener();
}

function DesktopSidebar({ sections, unread }: { sections: NavSection[]; unread: number }) {
  const collapsed = React.useSyncExternalStore(subscribeSidebar, getSidebarCollapsed, () => false);

  const toggle = () => setSidebarCollapsed(!collapsed);

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-e border-border bg-sidebar transition-[width] duration-200 lg:flex",
        collapsed ? "w-[76px]" : "w-[256px]",
      )}
    >
      <div className={cn("flex h-16 items-center border-b border-border/70 px-4", collapsed ? "justify-center" : "justify-between")}>
        <Link href="/dashboard" className="flex items-center gap-2.5" aria-label="روند">
          <RavandMark className="size-8" />
          {!collapsed ? (
            <span className="leading-tight">
              <span className="block text-[15px] font-bold text-foreground">روند</span>
              <span className="block text-[10.5px] text-muted">هوش پروژه‌ها</span>
            </span>
          ) : null}
        </Link>
        {!collapsed ? (
          <button
            type="button"
            onClick={toggle}
            className="rounded-md p-1.5 text-muted transition-colors hover:bg-surface-3 hover:text-foreground"
            aria-label="جمع کردن منو"
          >
            <Menu className="size-4" />
          </button>
        ) : null}
      </div>
      <div className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4">
        <SidebarContent sections={sections} unread={unread} collapsed={collapsed} />
      </div>
      <div className={cn("border-t border-border/70 p-3", collapsed && "flex justify-center")}>
        <button
          type="button"
          onClick={toggle}
          className={cn(
            "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-[12px] text-muted transition-colors hover:bg-surface-3 hover:text-foreground",
            collapsed && "justify-center",
          )}
          aria-label={collapsed ? "باز کردن منو" : "جمع کردن منو"}
        >
          <Menu className="size-4" />
          {!collapsed ? <span>جمع کردن منو</span> : null}
        </button>
      </div>
    </aside>
  );
}

function SidebarContent({
  sections,
  unread,
  collapsed,
  onNavigate,
}: {
  sections: NavSection[];
  unread: number;
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  return (
    <nav className="space-y-5" aria-label="ناوبری اصلی">
      {sections.map((section) => (
        <div key={section.label}>
          {!collapsed ? (
            <p className="mb-1.5 px-2.5 text-[10.5px] font-semibold uppercase tracking-wide text-muted/70">
              {section.label}
            </p>
          ) : (
            <div className="mx-auto mb-2 h-px w-6 bg-border" aria-hidden />
          )}
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = ICONS[item.icon] ?? LayoutDashboard;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "group relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-sidebar-active text-sidebar-active-foreground"
                        : "text-foreground-soft hover:bg-surface-3 hover:text-foreground",
                      collapsed && "justify-center px-0",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon className={cn("size-4.5 shrink-0", active ? "text-primary" : "text-muted group-hover:text-foreground-soft")} />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                    {item.badge === "inbox" && unread > 0 ? (
                      <span
                        className={cn(
                          "ms-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground",
                          collapsed && "absolute -top-1 -end-1 ms-0",
                        )}
                      >
                        {unread > 99 ? "۹۹+" : unread.toLocaleString("fa-IR")}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Topbar                                                              */
/* ------------------------------------------------------------------ */

function Topbar({
  user,
  organization,
  memberships,
  unread,
  canCreateProject,
  canInvite,
  onMenu,
  onSearch,
}: {
  user: ShellUser;
  organization: { id: string; name: string; role: keyof typeof ROLE_LABELS; demo: boolean };
  memberships: Membership[];
  unread: number;
  canCreateProject: boolean;
  canInvite: boolean;
  onMenu: () => void;
  onSearch: () => void;
}) {
  const router = useRouter();
  const [switching, startTransition] = React.useTransition();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-border bg-canvas/85 px-3 backdrop-blur-md sm:px-5">
      <button
        type="button"
        onClick={onMenu}
        className="rounded-md p-2 text-muted transition-colors hover:bg-surface-3 hover:text-foreground lg:hidden"
        aria-label="باز کردن منو"
      >
        <Menu className="size-5" />
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="hidden items-center gap-2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-foreground shadow-xs transition-colors hover:border-border-strong sm:flex"
            disabled={switching}
          >
            <span className="grid size-6 place-items-center rounded bg-primary-soft text-primary">
              <Building2 className="size-3.5" />
            </span>
            <span className="max-w-40 truncate">{organization.name}</span>
            <ChevronDown className="size-3.5 text-muted" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>سازمان‌های شما</DropdownMenuLabel>
          {memberships.map((membership) => (
            <DropdownMenuItem
              key={membership.organizationId}
              onSelect={() => {
                if (membership.organizationId === organization.id) return;
                startTransition(async () => {
                  await switchOrganizationAction(membership.organizationId);
                });
              }}
              className="justify-between"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="grid size-6 place-items-center rounded bg-surface-3 text-[10px] font-bold text-foreground-soft">
                  {membership.name.slice(0, 1)}
                </span>
                <span className="truncate">{membership.name}</span>
                {membership.demo ? (
                  <span className="rounded bg-warning-soft px-1 text-[9.5px] text-warning">دمو</span>
                ) : null}
              </span>
              {membership.organizationId === organization.id ? <Check className="size-3.5 text-primary" /> : null}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => router.push("/onboarding")}>
            <Plus className="size-4" />
            ساخت سازمان جدید
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <button
        type="button"
        onClick={onSearch}
        className="group flex h-9 flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 text-[12.5px] text-muted transition-colors hover:border-border-strong sm:max-w-md"
        aria-label="جستجو"
      >
        <Search className="size-4" />
        <span className="hidden sm:inline">جستجو در پروژه‌ها، تسک‌ها و افراد…</span>
        <span className="sm:hidden">جستجو…</span>
        <kbd className="ms-auto hidden rounded border border-border bg-surface-2 px-1.5 py-0.5 font-sans text-[10px] text-muted sm:inline">
          Ctrl K
        </kbd>
      </button>

      <div className="ms-auto flex items-center gap-1.5">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="hidden sm:inline-flex">
              <Plus className="size-4" />
              ایجاد
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            {canCreateProject ? (
              <DropdownMenuItem onSelect={() => router.push("/projects?new=1")}>
                <FolderKanban className="size-4" />
                پروژه جدید
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem onSelect={() => router.push("/calendar?new=1")}>
              <CalendarDays className="size-4" />
              رویداد تقویم
            </DropdownMenuItem>
            {canInvite ? (
              <DropdownMenuItem onSelect={() => router.push("/settings/members?invite=1")}>
                <Users className="size-4" />
                دعوت عضو جدید
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>

        <Link
          href="/inbox"
          className="relative grid size-9 place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-foreground"
          aria-label={unread > 0 ? `${unread} اعلان خوانده‌نشده` : "اعلان‌ها"}
        >
          <Bell className="size-4.5" />
          {unread > 0 ? (
            <span className="absolute end-1.5 top-1.5 grid min-w-3.5 place-items-center rounded-full bg-danger px-0.5 text-[9px] font-bold leading-3.5 text-white">
              {unread > 9 ? "۹+" : unread.toLocaleString("fa-IR")}
            </span>
          ) : null}
        </Link>

        <div className="hidden md:block">
          <ThemeToggle />
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30" aria-label="منوی کاربر">
              <Avatar name={user.name} color={user.avatarColor} size="md" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <div className="flex items-center gap-2.5 px-2.5 py-2">
              <Avatar name={user.name} color={user.avatarColor} size="lg" />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold">{user.name}</p>
                <p className="truncate text-[11px] text-muted">{user.email}</p>
                <p className="mt-0.5 text-[10.5px] text-primary">{ROLE_LABELS[organization.role]}</p>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => router.push("/settings/profile")}>پروفایل من</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push("/settings")}>تنظیمات سازمان</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => router.push("/settings/notifications")}>اعلان‌ها</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              destructive
              onSelect={() => {
                startTransition(async () => {
                  await logoutAction();
                });
              }}
            >
              <LogOut className="size-4" />
              خروج از حساب
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Mobile                                                              */
/* ------------------------------------------------------------------ */

function MobileNav({ sections, unread, onMenu }: { sections: NavSection[]; unread: number; onMenu: () => void }) {
  const pathname = usePathname();
  const items = sections.flatMap((section) => section.items).slice(0, 4);
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 flex items-stretch border-t border-border bg-surface/95 backdrop-blur-md lg:hidden"
      aria-label="ناوبری موبایل"
    >
      {items.map((item) => {
        const Icon = ICONS[item.icon] ?? LayoutDashboard;
        const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-1 flex-col items-center gap-1 py-2 text-[10px] font-medium transition-colors",
              active ? "text-primary" : "text-muted",
            )}
          >
            <span className="relative">
              <Icon className="size-5" />
              {item.badge === "inbox" && unread > 0 ? (
                <span className="absolute -end-1.5 -top-1 size-2 rounded-full bg-danger" />
              ) : null}
            </span>
            {item.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMenu}
        className="flex flex-1 flex-col items-center gap-1 py-2 text-[10px] font-medium text-muted"
      >
        <Menu className="size-5" />
        بیشتر
      </button>
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Command palette                                                     */
/* ------------------------------------------------------------------ */

function CommandPalette({
  open,
  onOpenChange,
  sections,
  canCreateProject,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: NavSection[];
  canCreateProject: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");

  const handleOpenChange = (next: boolean) => {
    if (!next) setQuery("");
    onOpenChange(next);
  };

  const actions = React.useMemo(() => {
    const nav = sections.flatMap((section) =>
      section.items.map((item) => ({ label: item.label, group: section.label, href: item.href, icon: item.icon })),
    );
    const quick = [
      ...(canCreateProject ? [{ label: "پروژه جدید", group: "ساخت سریع", href: "/projects?new=1", icon: "projects" }] : []),
      { label: "رویداد تقویم جدید", group: "ساخت سریع", href: "/calendar?new=1", icon: "calendar" },
      { label: "تنظیمات پروفایل", group: "حساب", href: "/settings/profile", icon: "settings" },
    ];
    return [...quick, ...nav];
  }, [sections, canCreateProject]);

  const filtered = query.trim()
    ? actions.filter((action) => action.label.includes(query.trim()) || action.group.includes(query.trim()))
    : actions;

  const go = (href: string) => {
    handleOpenChange(false);
    router.push(href);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent size="md" className="top-[12vh] translate-y-0 p-0" hideClose aria-describedby={undefined}>
        <div className="flex items-center gap-2 border-b border-border px-4">
          <Search className="size-4 text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                if (filtered[0]) go(filtered[0].href);
                else if (query.trim().length > 1) go(`/search?q=${encodeURIComponent(query.trim())}`);
              }
            }}
            placeholder="جستجو یا پرش سریع…"
            className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted"
            aria-label="جستجوی سریع"
          />
          <button type="button" onClick={() => handleOpenChange(false)} aria-label="بستن" className="text-muted hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <div className="scrollbar-thin max-h-[52vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <button
              type="button"
              onClick={() => go(`/search?q=${encodeURIComponent(query.trim())}`)}
              className="w-full rounded-md px-3 py-3 text-start text-[13px] text-muted hover:bg-surface-3"
            >
              جستجوی «{query}» در همه‌جا
            </button>
          ) : (
            filtered.map((action, index) => {
              const Icon = ICONS[action.icon] ?? LayoutDashboard;
              return (
                <button
                  key={`${action.href}-${action.label}`}
                  type="button"
                  onClick={() => go(action.href)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-start text-[13px] text-foreground-soft transition-colors hover:bg-surface-3 hover:text-foreground",
                    index === 0 && "bg-surface-2 text-foreground",
                  )}
                >
                  <Icon className="size-4 text-muted" />
                  <span>{action.label}</span>
                  <span className="ms-auto text-[10.5px] text-muted">{action.group}</span>
                </button>
              );
            })
          )}
          <div className="mt-2 border-t border-border px-3 pt-2 text-[10.5px] text-muted">
            با Enter به اولین نتیجه بروید · جستجوی متن کامل در همه ماژول‌ها
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
