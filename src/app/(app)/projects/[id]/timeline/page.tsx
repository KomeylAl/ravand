import type { Metadata } from "next";
import Link from "next/link";
import { requireOrgContext } from "@/server/auth/context";
import { listProjectTasks } from "@/server/services/tasks";
import { listProjectMilestones } from "@/server/services/milestones";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { formatJalali, faNum, addDays } from "@/lib/jalali";
import { TASK_STATUS_META, MILESTONE_STATUS_META } from "@/lib/labels";
import { isAuthorizationError } from "@/lib/errors";

export const instant = false;

export const metadata: Metadata = { title: "زمان‌بندی پروژه" };

const DAY_WIDTH = 34;

export default async function ProjectTimelinePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();
  let result;
  try {
    result = await Promise.all([listProjectTasks(ctx, id, { sort: "due" }), listProjectMilestones(ctx, id)]);
  } catch (error) {
    if (isAuthorizationError(error)) return null;
    throw error;
  }
  const [{ tasks }, milestones] = result;

  const dated = tasks.filter((task) => task.startDate || task.dueDate);
  const dates = [
    ...dated.flatMap((task) => [task.startDate, task.dueDate]),
    ...milestones.flatMap((milestone) => [milestone.dueDate]),
  ].filter((date): date is Date => Boolean(date));

  if (dates.length === 0) {
    return (
      <EmptyState
        title="داده‌ای برای زمان‌بندی نیست"
        description="برای نمایش گانت، تسک‌ها را با تاریخ شروع یا مهلت ثبت کنید."
      />
    );
  }

  const min = new Date(Math.min(...dates.map((date) => date.getTime())));
  const max = new Date(Math.max(...dates.map((date) => date.getTime())));
  const start = addDays(min, -3);
  const end = addDays(max, 7);
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000));
  const days = Array.from({ length: Math.min(totalDays, 180) }, (_, index) => addDays(start, index));
  const width = days.length * DAY_WIDTH;

  const offset = (date: Date) => Math.round((date.getTime() - start.getTime()) / 86_400_000) * DAY_WIDTH;
  const span = (from: Date, to: Date) =>
    Math.max(DAY_WIDTH, (Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1) * DAY_WIDTH);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted">
        <span>نمای گانت ساده بر اساس تاریخ شروع و مهلت</span>
        <span className="tnum">
          {formatJalali(start, "medium")} تا {formatJalali(end, "medium")}
        </span>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <div className="scrollbar-thin flex overflow-x-auto">
          <div className="w-56 shrink-0 border-e border-border">
            <div className="sticky top-0 flex h-12 items-center border-b border-border bg-surface-2 px-3 text-[11px] font-medium text-muted">
              تسک / مرحله
            </div>
            {dated.map((task) => (
              <div key={task.id} className="flex h-10 items-center gap-2 border-b border-border/60 px-3 last:border-0">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: task.status.color }} />
                <Link href={`/tasks/${task.id}`} className="truncate text-[11.5px] text-foreground-soft hover:text-primary">
                  {task.title}
                </Link>
              </div>
            ))}
            {milestones.map((milestone) => (
              <div key={milestone.id} className="flex h-10 items-center gap-2 border-b border-border/60 bg-warning-soft/20 px-3 last:border-0">
                <span className="size-2 shrink-0 rotate-45 bg-warning" />
                <span className="truncate text-[11.5px] text-foreground-soft">{milestone.name}</span>
              </div>
            ))}
          </div>

          <div className="relative" style={{ width }}>
            <div className="sticky top-0 flex h-12 border-b border-border bg-surface-2">
              {days.map((day) => {
                const weekend = [4, 5].includes((day.getDay() + 1) % 7);
                return (
                  <div
                    key={day.toISOString()}
                    className={`relative shrink-0 border-e border-border/40 px-0.5 pt-1 text-center text-[9px] ${weekend ? "bg-surface-3/60 text-muted" : "text-muted"}`}
                    style={{ width: DAY_WIDTH }}
                  >
                    <div className="tnum">{faNum(day.getDate())}</div>
                    <div className="opacity-70">{formatJalali(day, "dayMonth").split(" ")[1]?.slice(0, 4)}</div>
                  </div>
                );
              })}
            </div>

            {dated.map((task) => {
              const from = task.startDate ?? task.dueDate ?? start;
              const to = task.dueDate ?? task.startDate ?? from;
              const left = offset(from);
              const barWidth = span(from, to);
              const status = TASK_STATUS_META[task.status.category];
              return (
                <div key={task.id} className="relative h-10 border-b border-border/60">
                  {days.map((day, index) => (
                    <div
                      key={day.toISOString()}
                      className={`absolute inset-y-0 border-e border-border/20 ${[4, 5].includes((day.getDay() + 1) % 7) ? "bg-surface-3/30" : ""}`}
                      style={{ left: index * DAY_WIDTH, width: DAY_WIDTH }}
                    />
                  ))}
                  <Link
                    href={`/tasks/${task.id}`}
                    title={`${task.title} · ${status.label}`}
                    className="absolute top-2 flex h-6 items-center gap-1 overflow-hidden rounded px-1.5 text-[9.5px] font-medium text-white shadow-xs transition-opacity hover:opacity-85"
                    style={{ left: left + 2, width: barWidth - 4, backgroundColor: task.status.color }}
                  >
                    {task.assignee ? (
                      <Avatar name={task.assignee.name} color={task.assignee.avatarColor} size="xs" className="size-4 text-[8px] ring-0" />
                    ) : null}
                    <span className="truncate">{task.title}</span>
                  </Link>
                </div>
              );
            })}

            {milestones.map((milestone) => {
              const at = milestone.dueDate ?? start;
              return (
                <div key={milestone.id} className="relative h-10 border-b border-border/60 last:border-0">
                  <div className="absolute top-1.5" style={{ left: offset(at) - 8 }}>
                    <span
                      className="block size-4 rotate-45 border border-warning bg-warning/80"
                      title={`${milestone.name} · ${MILESTONE_STATUS_META[milestone.status].label}`}
                    />
                  </div>
                  <div className="absolute top-2.5 ps-2 text-[9.5px] text-muted" style={{ left: offset(at) + 12 }}>
                    {formatJalali(at, "medium")}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-muted">
        <span>راهنما:</span>
        {Object.entries(TASK_STATUS_META).map(([key, meta]) => (
          <span key={key} className="inline-flex items-center gap-1">
            <span className="size-2 rounded-sm" style={{ backgroundColor: TASK_STATUS_COLOR(key) }} />
            {meta.label}
          </span>
        ))}
        <Badge tone="warning">مرحله پروژه</Badge>
      </div>
    </div>
  );
}

function TASK_STATUS_COLOR(category: string) {
  const colors: Record<string, string> = {
    BACKLOG: "#94a3b8",
    TODO: "#3b82f6",
    IN_PROGRESS: "#0ea5e9",
    REVIEW: "#f59e0b",
    BLOCKED: "#ef4444",
    DONE: "#10b981",
  };
  return colors[category] ?? "#94a3b8";
}
