import type { Metadata } from "next";
import Link from "next/link";
import { Gauge, Users } from "lucide-react";
import { requireOrgContext, can } from "@/server/auth/context";
import { getWorkloadSnapshot } from "@/server/services/dashboard";
import { listProjects } from "@/server/services/projects";
import { PageHeader, StatCard } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatHours, formatPercent } from "@/lib/format";
import { formatJalali, faNum, toPersianDigits } from "@/lib/jalali";
import { WORKLOAD_LABELS, workloadLevel } from "@/modules/workload/capacity";
import { cn } from "@/lib/utils";

export const instant = false;

export const metadata: Metadata = { title: "حجم کار تیم" };

const DAY_TONE: Record<string, string> = {
  free: "bg-surface-3 text-muted",
  balanced: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300",
  busy: "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  overloaded: "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300",
};

export default async function WorkloadPage({
  searchParams,
}: {
  searchParams: Promise<{ project?: string; days?: string }>;
}) {
  const ctx = await requireOrgContext();
  if (!can(ctx, "report.view")) {
    return <PermissionDenied message="نمای حجم کار تیم برای نقش شما فعال نیست." />;
  }
  const params = await searchParams;
  const days = params.days === "7" || params.days === "30" ? Number(params.days) : 21;
  const [snapshot, projectsData] = await Promise.all([
    getWorkloadSnapshot(ctx, { projectId: params.project || undefined, days }),
    listProjects(ctx, { pageSize: 60, view: "active" }),
  ]);

  const { workload } = snapshot;
  const members = [...workload.members].sort((a, b) => b.utilization - a.utilization);
  const overloaded = members.filter((m) => m.utilization > 95).length;
  const averageUtilization =
    members.length > 0 ? members.reduce((sum, m) => sum + m.utilization, 0) / members.length : 0;
  const dayColumns = members[0]?.days ?? [];

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="حجم کار تیم"
        description="ظرفیت و بار کاری اعضا بر اساس برآورد تسک‌های باز و روزهای کاری سازمان."
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatCard label="میانگین بهره‌وری ظرفیت" value={formatPercent(averageUtilization)} icon={<Gauge />} tone={averageUtilization > 95 ? "danger" : averageUtilization > 75 ? "warning" : "success"} />
        <StatCard label="اعضای پرمشغله" value={`${faNum(overloaded)}/${faNum(members.length)}`} hint="بیش از ۹۵٪ ظرفیت" icon={<Users />} tone={overloaded > 0 ? "warning" : "success"} />
        <StatCard label="بار کل تیم" value={formatHours(workload.totalAssignedMinutes)} hint={`از ${formatHours(workload.totalCapacityMinutes)} ظرفیت`} icon={<Gauge />} tone="info" />
      </div>

      <form action="/workload" className="mb-4 flex flex-wrap items-center gap-2">
        <select
          name="project"
          defaultValue={params.project ?? ""}
          className="h-9.5 rounded-md border border-border-strong bg-surface px-2 text-[12.5px] shadow-xs focus:border-primary focus:outline-none"
        >
          <option value="">همه پروژه‌ها</option>
          {projectsData.items.map((project) => (
            <option key={project.id} value={project.id}>{project.name}</option>
          ))}
        </select>
        <select
          name="days"
          defaultValue={String(days)}
          className="h-9.5 rounded-md border border-border-strong bg-surface px-2 text-[12.5px] shadow-xs focus:border-primary focus:outline-none"
        >
          <option value="7">۷ روز آینده</option>
          <option value="21">۲۱ روز آینده</option>
          <option value="30">۳۰ روز آینده</option>
        </select>
        <button type="submit" className="h-9.5 rounded-md border border-border-strong bg-surface-3 px-3 text-[12.5px] text-foreground-soft hover:border-primary">
          اعمال
        </button>
        {params.project || params.days ? (
          <Link href="/workload" className="text-[11.5px] text-muted hover:text-foreground">پاک کردن فیلتر</Link>
        ) : null}
      </form>

      {members.length === 0 ? (
        <EmptyState title="داده‌ای برای نمایش نیست" description="در بازه انتخابی، تسک باز واگذارشده‌ای وجود ندارد." />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle>نقشه حرارتی ظرفیت</CardTitle>
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-muted">
              {Object.entries(WORKLOAD_LABELS).map(([level, meta]) => (
                <span key={level} className="flex items-center gap-1">
                  <span className={cn("size-2.5 rounded-sm", DAY_TONE[level])} />
                  {meta.label}
                </span>
              ))}
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[720px] border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="sticky start-0 z-10 min-w-44 bg-surface-2 px-3 py-2 text-start text-[10.5px] font-medium text-muted">عضو</th>
                  <th className="w-36 px-2 py-2 text-start text-[10.5px] font-medium text-muted">بهره‌وری</th>
                  {dayColumns.map((day) => (
                    <th key={day.date.toISOString()} className="w-9 px-0.5 py-2 text-center text-[9.5px] font-normal text-muted">
                      <span className="block">{toPersianDigits(day.date.getUTCDate())}</span>
                      <span className="block text-[8.5px] text-muted/70">{formatJalali(day.date, "short", "UTC").split(" ").pop()?.slice(0, 1)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  return (
                    <tr key={member.member.id} className="border-b border-border last:border-b-0">
                      <td className="sticky start-0 z-10 bg-surface px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <Avatar name={member.member.name} color={member.member.avatarColor} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">{member.member.name}</p>
                            <p className="truncate text-[9.5px] text-muted">{member.member.jobTitle ?? "عضو تیم"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="flex items-center gap-2">
                          <Progress
                            value={Math.min(100, member.utilization)}
                            tone={member.utilization > 95 ? "danger" : member.utilization > 75 ? "warning" : "success"}
                          />
                          <span className="tnum w-9 text-end text-[10.5px] font-medium">{faNum(Math.round(member.utilization))}٪</span>
                        </div>
                        <span className="text-[9.5px] text-muted">
                          {formatHours(member.assignedMinutes)} / {formatHours(member.capacityMinutes)}
                        </span>
                      </td>
                      {member.days.map((day) => {
                        const dayLevel = workloadLevel(day.minutes === 0 ? 0 : Math.min(100, (day.minutes / (8 * 60)) * 100));
                        return (
                          <td key={day.date.toISOString()} className="px-0.5 py-2.5 text-center">
                            <span
                              className={cn(
                                "inline-grid size-7 place-items-center rounded text-[8.5px] tnum",
                                day.minutes === 0 ? "bg-surface-2 text-muted/40" : DAY_TONE[dayLevel],
                              )}
                              title={`${formatJalali(day.date, "medium", "UTC")} — ${formatHours(day.minutes)}`}
                            >
                              {day.minutes === 0 ? "·" : toPersianDigits(Math.round(day.minutes / 60))}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <p className="mt-3 text-[10.5px] leading-5 text-muted">
        محاسبه: مجموع برآورد ساعت تسک‌های باز واگذارشده، توزیع‌شده روی روزهای کاری سازمان تا مهلت تسک. اعداد مربع‌ها ساعت کار روزانه است.
      </p>
    </div>
  );
}
