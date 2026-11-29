import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, CircleDashed, Clock } from "lucide-react";
import { requireOrgContext } from "@/server/auth/context";
import { getMyWork } from "@/server/services/tasks";
import { toggleTaskAction } from "@/server/actions/tasks";
import { PageHeader, StatCard } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { Avatar } from "@/components/ui/avatar";
import { ActionButton } from "@/components/app/action-button";
import { formatJalali, deadlineLabel, faNum } from "@/lib/jalali";
import { PRIORITY_META, TASK_STATUS_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "کارهای من" };

const TABS = [
  { key: "all", label: "همه بازها" },
  { key: "overdue", label: "عقب‌افتاده" },
  { key: "today", label: "امروز" },
  { key: "week", label: "این هفته" },
  { key: "upcoming", label: "آینده" },
  { key: "nodate", label: "بدون مهلت" },
  { key: "done", label: "انجام‌شده" },
] as const;

export default async function MyWorkPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const ctx = await requireOrgContext();
  const { tab = "all" } = await searchParams;
  const data = await getMyWork(ctx);
  const now = new Date();

  const counts = {
    overdue: data.buckets.overdue.length,
    today: data.buckets.today.length,
    week: data.buckets.week.length,
    upcoming: data.buckets.upcoming.length,
    nodate: data.buckets.nodate.length,
    done: data.buckets.done.length,
  };

  const tasks =
    tab === "done"
      ? data.buckets.done
      : tab === "overdue"
        ? data.buckets.overdue
        : tab === "today"
          ? data.buckets.today
          : tab === "week"
            ? data.buckets.week
            : tab === "upcoming"
              ? data.buckets.upcoming
              : tab === "nodate"
                ? data.buckets.nodate
                : [
                    ...data.buckets.overdue,
                    ...data.buckets.today,
                    ...data.buckets.week,
                    ...data.buckets.upcoming,
                    ...data.buckets.nodate,
                  ];

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader title="کارهای من" description="تمام تسک‌های واگذارشده به شما، بر اساس مهلت" />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="عقب‌افتاده" value={faNum(counts.overdue)} hint="نیازمند رسیدگی فوری" icon={<Clock />} tone={counts.overdue ? "danger" : "success"} />
        <StatCard label="سررسید امروز" value={faNum(counts.today)} hint="تا پایان امروز" icon={<CircleDashed />} tone="warning" />
        <StatCard label="این هفته" value={faNum(counts.week)} hint={`${faNum(data.total)} تسک باز در مجموع`} icon={<CheckCircle2 />} tone="info" />
      </div>

      <div className="scrollbar-thin mt-5 flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((item) => {
          const active = tab === item.key;
          const count =
            item.key === "all" ? data.total : counts[item.key as keyof typeof counts];
          return (
            <Link
              key={item.key}
              href={item.key === "all" ? "/my-work" : `/my-work?tab=${item.key}`}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[12px] transition-colors ${
                active
                  ? "border-primary bg-primary-soft text-primary-strong"
                  : "border-border bg-surface text-muted hover:text-foreground"
              }`}
            >
              {item.label}
              <span className="ms-1.5 tnum text-[10px] opacity-70">{faNum(count)}</span>
            </Link>
          );
        })}
      </div>

      <div className="mt-3">
        {tasks.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 />}
            title={tab === "done" ? "تسک انجام‌شده‌ای نیست" : "کاری در این بخش نیست"}
            description="با تغییر فیلترها یا افزودن تسک جدید، این فهرست پر می‌شود."
          />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {tasks.map((task) => {
              const due = deadlineLabel(task.dueDate, now);
              const status = TASK_STATUS_META[task.status.category];
              const done = task.status.category === "DONE";
              return (
                <li key={task.id} className="flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60">
                  <ActionButton
                    action={toggleTaskAction}
                    id={task.id}
                    variant="ghost"
                    size="icon-sm"
                    title={done ? "بازگرداندن" : "تکمیل تسک"}
                    iconOnly
                    icon={done ? <CheckCircle2 className="size-4 text-success" /> : <CircleDashed className="size-4 text-muted" />}
                  />
                  <div className="min-w-0 flex-1">
                    <Link href={`/tasks/${task.id}`} className={`block truncate text-[13px] font-medium ${done ? "text-muted line-through" : "text-foreground"}`}>
                      {task.title}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10.5px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <span className="size-1.5 rounded-full" style={{ backgroundColor: task.project.color }} />
                        {task.project.name}
                      </span>
                      <span>· {task.project.key} </span>
                      {task.dueDate ? (
                        <span className={due.tone === "danger" ? "text-danger" : due.tone === "warning" ? "text-warning" : ""}>
                          · {formatJalali(task.dueDate, "medium")}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {task.labels.slice(0, 2).map(({ label }) => (
                      <Badge key={label.id} dot={label.color}>
                        {label.name}
                      </Badge>
                    ))}
                    <Badge tone={PRIORITY_META[task.priority].tone}>{PRIORITY_META[task.priority].label}</Badge>
                    {!done ? <Badge tone={status.tone}>{status.label}</Badge> : null}
                    {task.assignee ? <Avatar name={task.assignee.name} color={task.assignee.avatarColor} size="xs" /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
