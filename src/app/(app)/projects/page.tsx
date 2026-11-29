import type { Metadata } from "next";
import Link from "next/link";
import { FolderKanban, Plus, RefreshCw, Search } from "lucide-react";
import { requireOrgContext, can } from "@/server/auth/context";
import { getProjectFormOptions, listProjects } from "@/server/services/projects";
import { createProjectAction, refreshAllHealthAction } from "@/server/actions/projects";
import { PageHeader } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { Pagination } from "@/components/ui/table";
import { AvatarGroup } from "@/components/ui/avatar";
import { DialogForm } from "@/components/app/dialog-form";
import { ActionButton } from "@/components/app/action-button";
import { formatJalali, faNum, deadlineLabel } from "@/lib/jalali";
import { formatMoney } from "@/lib/format";
import { HEALTH_META, PRIORITY_META, PROJECT_STATUS_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "پروژه‌ها" };

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await requireOrgContext();
  const sp = await searchParams;
  const get = (key: string) => (typeof sp[key] === "string" ? (sp[key] as string) : undefined);

  const page = Math.max(1, Number(get("page") ?? 1));
  const filters = {
    search: get("q"),
    status: get("status"),
    health: get("health"),
    view: (get("view") as "active" | "archived" | "all" | undefined) ?? "active",
    sort: (get("sort") as "updated" | "due" | "name" | "health" | undefined) ?? "updated",
    page,
  };

  const [{ items, total, pages }, options] = await Promise.all([
    listProjects(ctx, filters),
    getProjectFormOptions(ctx),
  ]);

  const canCreate = can(ctx, "project.create");
  const canUpdate = can(ctx, "project.update");
  const canFinance = can(ctx, "finance.view");

  const autoOpenNew = get("new") === "1";
  const closeParams = new URLSearchParams();
  if (filters.search) closeParams.set("q", filters.search);
  if (filters.status) closeParams.set("status", filters.status);
  if (filters.health) closeParams.set("health", filters.health);
  if (filters.view !== "active") closeParams.set("view", filters.view);
  if (filters.sort !== "updated") closeParams.set("sort", filters.sort);
  const closeQuery = closeParams.toString();
  const closeHref = closeQuery ? `/projects?${closeQuery}` : "/projects";

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="پروژه‌ها"
        description={`${faNum(total)} پروژه در نمای ${filters.view === "archived" ? "بایگانی" : filters.view === "all" ? "همه" : "فعال"}`}
        actions={
          <>
            {canUpdate ? (
              <ActionButton action={refreshAllHealthAction} id="all" variant="secondary" icon={<RefreshCw className="size-4" />}>
                بازمحاسبه سلامت
              </ActionButton>
            ) : null}
            {canCreate ? (
              <DialogForm
                key={autoOpenNew ? "auto-open" : "idle"}
                triggerLabel="پروژه جدید"
                triggerIcon={<Plus className="size-4" />}
                title="ساخت پروژه"
                description="کلید پروژه پیشوند شناسه تسک‌ها خواهد بود و بعداً قابل ویرایش نیست."
                submitLabel="ساخت پروژه"
                autoOpen={autoOpenNew}
                autoOpenCloseHref={closeHref}
                action={createProjectAction}
                wide
                fields={[
                  { name: "name", label: "نام پروژه", type: "text", required: true, placeholder: "بازطراحی وب‌سایت" },
                  { name: "key", label: "کلید پروژه", type: "text", required: true, placeholder: "WEB" },
                  { name: "description", label: "توضیحات", type: "textarea", full: true },
                  {
                    name: "status",
                    label: "وضعیت",
                    type: "select",
                    defaultValue: "PLANNING",
                    options: Object.entries(PROJECT_STATUS_META)
                      .filter(([key]) => key !== "ARCHIVED")
                      .map(([value, meta]) => ({ value, label: meta.label })),
                  },
                  {
                    name: "priority",
                    label: "اولویت",
                    type: "select",
                    defaultValue: "MEDIUM",
                    options: Object.entries(PRIORITY_META).map(([value, meta]) => ({ value, label: meta.label })),
                  },
                  { name: "color", label: "رنگ", type: "color", defaultValue: "#0f766e", hint: "کد هگز مانند #0f766e" },
                  {
                    name: "visibility",
                    label: "سطح دسترسی",
                    type: "select",
                    defaultValue: "ORGANIZATION",
                    options: [
                      { value: "ORGANIZATION", label: "همه اعضای سازمان" },
                      { value: "RESTRICTED", label: "فقط اعضای پروژه" },
                    ],
                  },
                  {
                    name: "clientId",
                    label: "مشتری",
                    type: "select",
                    options: options.clients.map((client) => ({ value: client.id, label: client.name })),
                  },
                  {
                    name: "teamId",
                    label: "تیم",
                    type: "select",
                    options: options.teams.map((team) => ({ value: team.id, label: team.name })),
                  },
                  {
                    name: "managerId",
                    label: "مدیر پروژه",
                    type: "select",
                    options: options.members.map((member) => ({ value: member.id, label: member.name })),
                  },
                  { name: "startDate", label: "تاریخ شروع", type: "date" },
                  { name: "dueDate", label: "مهلت پایان", type: "date" },
                  ...(canFinance
                    ? ([
                        { name: "contractValue", label: "ارزش قرارداد", type: "number", min: 0, hint: "به واحد پول سازمان" },
                        { name: "plannedCost", label: "هزینه برنامه‌ریزی‌شده", type: "number", min: 0 },
                        {
                          name: "currency",
                          label: "واحد پول",
                          type: "select",
                          defaultValue: ctx.organization.currency,
                          options: [
                            { value: "IRT", label: "تومان" },
                            { value: "IRR", label: "ریال" },
                            { value: "USD", label: "دلار" },
                            { value: "EUR", label: "یورو" },
                          ],
                        },
                      ] satisfies Parameters<typeof DialogForm>[0]["fields"])
                    : []),
                  {
                    name: "memberIds",
                    label: "اعضای پروژه",
                    type: "checkboxes",
                    full: true,
                    options: options.members.map((member) => ({
                      value: member.id,
                      label: member.jobTitle ? `${member.name} — ${member.jobTitle}` : member.name,
                    })),
                  },
                ]}
              />
            ) : null}
          </>
        }
      />

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2 rounded-lg border border-border bg-surface p-3">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input name="q" defaultValue={filters.search} placeholder="جستجو بر اساس نام، کلید یا توضیحات…" className="ps-9" aria-label="جستجو در پروژه‌ها" />
        </div>
        <NativeSelect name="status" defaultValue={filters.status ?? ""} className="w-36" aria-label="وضعیت">
          <option value="">همه وضعیت‌ها</option>
          {Object.entries(PROJECT_STATUS_META).map(([value, meta]) => (
            <option key={value} value={value}>{meta.label}</option>
          ))}
        </NativeSelect>
        <NativeSelect name="health" defaultValue={filters.health ?? ""} className="w-36" aria-label="سلامت">
          <option value="">همه سلامت‌ها</option>
          {Object.entries(HEALTH_META).map(([value, meta]) => (
            <option key={value} value={value}>{meta.label}</option>
          ))}
        </NativeSelect>
        <NativeSelect name="view" defaultValue={filters.view} className="w-32" aria-label="نمای پروژه">
          <option value="active">فعال</option>
          <option value="archived">بایگانی</option>
          <option value="all">همه</option>
        </NativeSelect>
        <NativeSelect name="sort" defaultValue={filters.sort} className="w-36" aria-label="مرتب‌سازی">
          <option value="updated">آخرین به‌روزرسانی</option>
          <option value="due">مهلت</option>
          <option value="name">نام</option>
          <option value="health">سلامت</option>
        </NativeSelect>
        <Button type="submit" size="md" variant="secondary">اعمال</Button>
        <Link href="/projects" className="px-2 py-2 text-[12px] text-muted hover:text-foreground">پاک‌کردن</Link>
      </form>

      {items.length === 0 ? (
        <EmptyState
          icon={<FolderKanban />}
          title="پروژه‌ای یافت نشد"
          description="با تغییر فیلترها دوباره تلاش کنید یا اولین پروژه را بسازید."
          actionHref={canCreate ? "/projects?new=1" : undefined}
          action={canCreate ? "پروژه جدید" : undefined}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((project) => {
            const status = PROJECT_STATUS_META[project.status];
            const health = HEALTH_META[project.health];
            const due = deadlineLabel(project.dueDate);
            return (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="group flex flex-col rounded-lg border border-border bg-surface p-4 shadow-xs transition-colors hover:border-border-strong"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-md text-[13px] font-bold text-white" style={{ backgroundColor: project.color }}>
                      {project.key.slice(0, 2)}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-[13.5px] font-semibold text-foreground group-hover:text-primary">{project.name}</h3>
                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        {project.client?.name ?? project.team?.name ?? "پروژه داخلی"}
                      </p>
                    </div>
                  </div>
                  <Badge tone={health.tone}>{health.label}</Badge>
                </div>

                <p className="mt-3 line-clamp-2 min-h-9 text-[12px] leading-5 text-muted">
                  {project.description ?? "بدون توضیح"}
                </p>

                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[10.5px] text-muted">
                    <span>پیشرفت</span>
                    <span className="tnum">{faNum(project.taskStats.progress)}٪</span>
                  </div>
                  <Progress value={project.taskStats.progress} tone={project.taskStats.overdue > 0 ? "warning" : "success"} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-[10.5px] text-muted">
                  <Badge tone={status.tone}>{status.label}</Badge>
                  <Badge tone={PRIORITY_META[project.priority].tone}>{PRIORITY_META[project.priority].label}</Badge>
                  {project.taskStats.overdue > 0 ? (
                    <span className="text-danger">{faNum(project.taskStats.overdue)} معوق</span>
                  ) : null}
                  {project.dueDate ? <span>· {formatJalali(project.dueDate, "medium")}</span> : null}
                </div>

                <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
                  <div className="flex items-center gap-3 text-[10.5px] text-muted">
                    <span className="tnum">{faNum(project.taskStats.done)}/{faNum(project.taskStats.total)} تسک</span>
                    {canFinance && project.contractValue ? <span>{formatMoney(project.contractValue, project.currency, true)}</span> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    {project.members.length > 0 ? (
                      <AvatarGroup people={project.members.map((m) => ({ name: m.user.name, color: m.user.avatarColor }))} max={3} size="xs" />
                    ) : (
                      <span className="text-[10px] text-muted">بدون عضو</span>
                    )}
                    <span className={due.tone === "danger" ? "text-[10px] text-danger" : "text-[10px] text-muted"}>{due.text}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {pages > 1 ? (
        <Pagination
          page={page}
          pageCount={pages}
          className="mt-6"
          baseHref={(target) => {
            const params = new URLSearchParams();
            if (filters.search) params.set("q", filters.search);
            if (filters.status) params.set("status", filters.status);
            if (filters.health) params.set("health", filters.health);
            if (filters.view !== "active") params.set("view", filters.view);
            if (filters.sort !== "updated") params.set("sort", filters.sort);
            params.set("page", String(target));
            return `/projects?${params.toString()}`;
          }}
        />
      ) : null}
    </div>
  );
}
