import type { Metadata } from "next";
import Link from "next/link";
import { ListFilter, Plus, Search } from "lucide-react";
import { requireOrgContext } from "@/server/auth/context";
import { getTaskFormOptions, listProjectTasks } from "@/server/services/tasks";
import { createTaskAction } from "@/server/actions/tasks";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/states";
import { Table, TableWrap, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { DialogForm } from "@/components/app/dialog-form";
import { formatJalali, faNum, deadlineLabel } from "@/lib/jalali";
import { PRIORITY_META, TASK_STATUS_META } from "@/lib/labels";
import { isAuthorizationError } from "@/lib/errors";

export const instant = false;

export const metadata: Metadata = { title: "فهرست تسک‌ها" };

export default async function ProjectListPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const get = (key: string) => (typeof sp[key] === "string" ? (sp[key] as string) : undefined);
  const ctx = await requireOrgContext();

  const filters = {
    search: get("q"),
    statusId: get("status"),
    assigneeId: get("assignee"),
    priority: get("priority"),
    due: get("due") as "overdue" | "today" | "week" | "none" | undefined,
    sort: (get("sort") as "manual" | "due" | "priority" | "created" | "updated" | undefined) ?? "manual",
  };

  let result;
  try {
    result = await Promise.all([listProjectTasks(ctx, id, filters), getTaskFormOptions(ctx, id)]);
  } catch (error) {
    if (isAuthorizationError(error)) return null;
    throw error;
  }
  const [{ tasks }, options] = result;

  const now = new Date();
  const fields = [
    { name: "title", label: "عنوان", type: "text" as const, required: true, full: true },
    { name: "description", label: "توضیحات", type: "textarea" as const, full: true },
    {
      name: "statusId",
      label: "وضعیت",
      type: "select" as const,
      options: options.statuses.map((status) => ({ value: status.id, label: status.name })),
      defaultValue: options.statuses[0]?.id,
    },
    {
      name: "priority",
      label: "اولویت",
      type: "select" as const,
      defaultValue: "MEDIUM",
      options: Object.entries(PRIORITY_META).map(([value, meta]) => ({ value, label: meta.label })),
    },
    {
      name: "assigneeId",
      label: "مسئول",
      type: "select" as const,
      options: options.members.map((member) => ({ value: member.id, label: member.name })),
    },
    { name: "dueDate", label: "مهلت", type: "date" as const },
    { name: "estimateMinutes", label: "برآورد (دقیقه)", type: "number" as const, min: 0, defaultValue: "60" },
    {
      name: "milestoneId",
      label: "مرحله",
      type: "select" as const,
      options: options.milestones.map((milestone) => ({ value: milestone.id, label: milestone.name })),
    },
  ];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[13px] font-semibold">
          <ListFilter className="size-4 text-muted" />
          {faNum(tasks.length)} تسک
        </h2>
        {options.canCreate ? (
          <DialogForm
            triggerLabel="تسک جدید"
            triggerIcon={<Plus className="size-4" />}
            title="ساخت تسک"
            submitLabel="ساخت تسک"
            fields={fields}
            hidden={{ projectId: id }}
            action={createTaskAction}
          />
        ) : null}
      </div>

      <form method="get" className="mb-4 flex flex-wrap items-end gap-2 rounded-lg border border-border bg-surface p-3">
        <div className="relative min-w-44 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input name="q" defaultValue={filters.search} placeholder="جستجوی عنوان…" className="ps-9" aria-label="جستجوی تسک" />
        </div>
        <NativeSelect name="status" defaultValue={filters.statusId ?? ""} className="w-36" aria-label="وضعیت">
          <option value="">همه وضعیت‌ها</option>
          {options.statuses.map((status) => (
            <option key={status.id} value={status.id}>{status.name}</option>
          ))}
        </NativeSelect>
        <NativeSelect name="assignee" defaultValue={filters.assigneeId ?? ""} className="w-36" aria-label="مسئول">
          <option value="">همه افراد</option>
          <option value="unassigned">بدون مسئول</option>
          {options.members.map((member) => (
            <option key={member.id} value={member.id}>{member.name}</option>
          ))}
        </NativeSelect>
        <NativeSelect name="priority" defaultValue={filters.priority ?? ""} className="w-32" aria-label="اولویت">
          <option value="">همه اولویت‌ها</option>
          {Object.entries(PRIORITY_META).map(([value, meta]) => (
            <option key={value} value={value}>{meta.label}</option>
          ))}
        </NativeSelect>
        <NativeSelect name="due" defaultValue={filters.due ?? ""} className="w-32" aria-label="مهلت">
          <option value="">همه مهلت‌ها</option>
          <option value="overdue">عقب‌افتاده</option>
          <option value="today">امروز</option>
          <option value="week">این هفته</option>
          <option value="none">بدون مهلت</option>
        </NativeSelect>
        <NativeSelect name="sort" defaultValue={filters.sort} className="w-36" aria-label="مرتب‌سازی">
          <option value="manual">ترتیب دستی</option>
          <option value="due">مهلت</option>
          <option value="priority">اولویت</option>
          <option value="created">جدیدترین</option>
          <option value="updated">آخرین تغییر</option>
        </NativeSelect>
        <Button type="submit" variant="secondary">اعمال</Button>
        <Link href={`/projects/${id}/list`} className="px-2 py-2 text-[12px] text-muted hover:text-foreground">پاک‌کردن</Link>
      </form>

      {tasks.length === 0 ? (
        <EmptyState title="تسکی یافت نشد" description="فیلترها را تغییر دهید یا تسک جدیدی بسازید." />
      ) : (
        <TableWrap>
          <Table>
            <THead>
              <tr>
                <TH>عنوان</TH>
                <TH>وضعیت</TH>
                <TH>اولویت</TH>
                <TH>مسئول</TH>
                <TH>مهلت</TH>
                <TH>برچسب‌ها</TH>
              </tr>
            </THead>
            <TBody>
              {tasks.map((task) => {
                const status = TASK_STATUS_META[task.status.category];
                const due = deadlineLabel(task.dueDate, now);
                return (
                  <TR key={task.id}>
                    <TD className="max-w-72">
                      <Link href={`/tasks/${task.id}`} className="block truncate font-medium text-foreground hover:text-primary">
                        {task.title}
                      </Link>
                      <span className="text-[10.5px] text-muted">
                        {task._count.subtasks > 0 ? `${faNum(task._count.subtasks)} زیرتسک · ` : ""}
                        {faNum(task._count.comments)} دیدگاه
                      </span>
                    </TD>
                    <TD><Badge tone={status.tone}>{status.label}</Badge></TD>
                    <TD><Badge tone={PRIORITY_META[task.priority].tone}>{PRIORITY_META[task.priority].label}</Badge></TD>
                    <TD>
                      {task.assignee ? (
                        <span className="flex items-center gap-1.5">
                          <Avatar name={task.assignee.name} color={task.assignee.avatarColor} size="xs" />
                          <span className="text-[12px]">{task.assignee.name}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted">بدون مسئول</span>
                      )}
                    </TD>
                    <TD>
                      <span className={`tnum text-[11.5px] ${due.tone === "danger" ? "text-danger" : due.tone === "warning" ? "text-warning" : "text-muted"}`}>
                        {task.dueDate ? formatJalali(task.dueDate, "medium") : "—"}
                      </span>
                    </TD>
                    <TD>
                      <span className="flex flex-wrap gap-1">
                        {task.labels.slice(0, 2).map(({ label }) => (
                          <Badge key={label.id} dot={label.color}>{label.name}</Badge>
                        ))}
                      </span>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </TableWrap>
      )}
    </div>
  );
}
