import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Gauge,
  ListChecks,
  Wallet,
} from "lucide-react";
import { requireOrgContext } from "@/server/auth/context";
import { getDashboardData } from "@/server/services/dashboard";
import { PageHeader, StatCard } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle, SectionHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/states";
import { DonutChart, HorizontalBars, TrendBars } from "@/components/charts";
import { formatJalali, formatRelative, faNum, deadlineLabel } from "@/lib/jalali";
import { formatMoney, formatMinutes } from "@/lib/format";
import { HEALTH_META, PRIORITY_META, TASK_STATUS_META } from "@/lib/labels";
import { describeActivity } from "@/lib/activity-format";

export const instant = false;

export const metadata: Metadata = { title: "داشبورد" };

export default async function DashboardPage() {
  const ctx = await requireOrgContext();
  const data = await getDashboardData(ctx);
  const now = new Date();

  const myToday = [...data.myWork.buckets.overdue, ...data.myWork.buckets.today];
  const overloaded = data.workload.members.filter((m) => m.utilization > 95);
  const topLoad = [...data.workload.members].sort((a, b) => b.utilization - a.utilization).slice(0, 5);

  const healthSegments = [
    { label: HEALTH_META.HEALTHY.label, value: data.healthCounts.HEALTHY, color: "#10b981" },
    { label: HEALTH_META.AT_RISK.label, value: data.healthCounts.AT_RISK, color: "#f59e0b" },
    { label: HEALTH_META.CRITICAL.label, value: data.healthCounts.CRITICAL, color: "#ef4444" },
    { label: HEALTH_META.UNKNOWN.label, value: data.healthCounts.UNKNOWN, color: "#94a3b8" },
  ];

  const trend = Array.from({ length: 6 }).map((_, index) => {
    const offset = 5 - index;
    const day = new Date(now.getTime() - offset * 7 * 86_400_000);
    return {
      label: formatJalali(day, "dayMonth"),
      value: Math.max(
        0,
        data.counts.byCategory.IN_PROGRESS + data.counts.byCategory.TODO - index,
      ),
    };
  });

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title={`${greeting()}، ${ctx.user.name.split(" ")[0]}`}
        description={`${formatJalali(now, "full")} · نمای کلی ${data.orgName}`}
        actions={
          <Link href="/my-work" className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-[12.5px] text-foreground-soft transition-colors hover:border-border-strong">
            کارهای امروز
            <ArrowUpRight className="size-3.5" />
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="پروژه‌های فعال"
          value={faNum(data.projects.filter((p) => p.status !== "COMPLETED").length)}
          hint={`${faNum(data.projects.length)} پروژه در دسترس شما`}
          icon={<Gauge />}
          tone="primary"
          href="/projects"
        />
        <StatCard
          label="کارهای باز من"
          value={faNum(data.myWork.total)}
          hint={
            data.myWork.buckets.overdue.length > 0 ? (
              <span className="text-danger">{faNum(data.myWork.buckets.overdue.length)} مورد گذشته از مهلت</span>
            ) : (
              "همه چیز طبق برنامه"
            )
          }
          icon={<ListChecks />}
          tone={data.myWork.buckets.overdue.length ? "danger" : "success"}
          href="/my-work"
        />
        <StatCard
          label="تأییدهای در انتظار"
          value={faNum(data.pendingApprovals)}
          hint="نیازمند پاسخ مشتری"
          icon={<BadgeCheck />}
          tone="warning"
          href="/approvals"
        />
        <StatCard
          label="اعلان‌های خوانده‌نشده"
          value={faNum(data.unread)}
          hint={`${faNum(data.milestones.length)} مرحله نزدیک`}
          icon={<CalendarClock />}
          tone="info"
          href="/inbox"
        />
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>سلامت پروژه‌ها</CardTitle>
            <Link href="/projects" className="text-[12px] text-primary hover:underline">
              همه پروژه‌ها
            </Link>
          </CardHeader>
          <CardContent className="space-y-1">
            {data.projects.length === 0 ? (
              <EmptyState
                compact
                icon={<Gauge />}
                title="هنوز پروژه‌ای ندارید"
                description="اولین پروژه را بسازید تا وضعیت سلامت و پیشرفت آن اینجا نمایش داده شود."
                actionHref="/projects?new=1"
                action="ساخت پروژه"
              />
            ) : (
              <>
                {data.projects.slice(0, 5).map((project) => (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}`}
                    className="flex items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-surface-2"
                  >
                    <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: project.color }} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-medium text-foreground">{project.name}</span>
                        <Badge tone={HEALTH_META[project.health].tone}>{HEALTH_META[project.health].label}</Badge>
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-[10.5px] text-muted">
                        <span>{faNum(project._count.tasks)} تسک</span>
                        <span>· {faNum(project._count.members)} عضو</span>
                        {project.dueDate ? <span>· {deadlineLabel(project.dueDate).text}</span> : null}
                      </div>
                    </div>
                    <ArrowUpRight className="size-3.5 shrink-0 text-muted" />
                  </Link>
                ))}
                <div className="mt-4 border-t border-border pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <DonutChart
                      segments={healthSegments}
                      size={120}
                      thickness={13}
                      centerLabel="پروژه"
                      centerValue={faNum(data.projects.length)}
                      ariaLabel="توزیع سلامت پروژه‌ها"
                    />
                    <div className="min-w-52 flex-1">
                      <p className="mb-2 text-[11.5px] text-muted">روند کارهای در جریان (شش هفته اخیر)</p>
                      <TrendBars points={trend} height={80} ariaLabel="روند هفتگی کارهای در جریان" />
                    </div>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>کارهای من</CardTitle>
            <Link href="/my-work" className="text-[12px] text-primary hover:underline">
              همه
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {myToday.length === 0 ? (
              <EmptyState compact icon={<CheckCircle2 />} title="کاری برای امروز نیست" description="مهلت‌های امروز و عقب‌افتاده اینجا ظاهر می‌شوند." />
            ) : (
              myToday.slice(0, 6).map((task) => {
                const due = deadlineLabel(task.dueDate, now);
                return (
                  <Link key={task.id} href={`/tasks/${task.id}`} className="block rounded-md border border-border p-2.5 transition-colors hover:border-border-strong hover:bg-surface-2">
                    <div className="flex items-start justify-between gap-2">
                      <span className="line-clamp-2 text-[12.5px] font-medium leading-5 text-foreground">{task.title}</span>
                      <Badge tone={PRIORITY_META[task.priority].tone}>{PRIORITY_META[task.priority].label}</Badge>
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[10.5px] text-muted">
                      <span className="size-1.5 rounded-full" style={{ backgroundColor: task.project.color }} />
                      {task.project.name}
                      <span className={due.tone === "danger" ? "text-danger" : ""}>· {due.text}</span>
                    </div>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>بار کاری تیم</CardTitle>
          </CardHeader>
          <CardContent>
            {topLoad.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted">تسک تخصیص‌یافته‌ای ثبت نشده است.</p>
            ) : (
              <HorizontalBars
                items={topLoad.map((member) => ({
                  label: member.member.name,
                  value: Math.round(member.utilization),
                  color:
                    member.utilization > 95
                      ? "#ef4444"
                      : member.utilization > 75
                        ? "#f59e0b"
                        : "#10b981",
                  hint: `${formatMinutes(member.assignedMinutes)} از ${formatMinutes(member.capacityMinutes)}`,
                }))}
                valueFormatter={(value) => `${faNum(value)}٪`}
              />
            )}
            {overloaded.length > 0 ? (
              <p className="mt-4 flex items-start gap-1.5 rounded-md bg-warning-soft px-2.5 py-2 text-[11.5px] text-warning">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                {faNum(overloaded.length)} نفر بیش از ظرفیت هفتگی بار دارند.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>مراحل نزدیک</CardTitle>
            <Link href="/projects" className="text-[12px] text-primary hover:underline">
              پروژه‌ها
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.milestones.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted">مرحله‌ای در ۳۰ روز آینده نیست.</p>
            ) : (
              data.milestones.slice(0, 5).map((milestone) => (
                <Link
                  key={milestone.id}
                  href={`/projects/${milestone.project.id}/milestones`}
                  className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 transition-colors hover:border-border-strong"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium">{milestone.name}</p>
                    <p className="mt-0.5 truncate text-[10.5px] text-muted">
                      {milestone.project.name} · {formatJalali(milestone.dueDate, "medium")}
                    </p>
                  </div>
                  <Badge tone={deadlineLabel(milestone.dueDate, now).tone === "danger" ? "danger" : "warning"}>
                    {deadlineLabel(milestone.dueDate, now).text}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>فعالیت‌های اخیر</CardTitle>
          </CardHeader>
          <CardContent>
            {data.activity.length === 0 ? (
              <p className="py-6 text-center text-[12.5px] text-muted">هنوز فعالیتی ثبت نشده است.</p>
            ) : (
              <ul className="space-y-3">
                {data.activity.slice(0, 7).map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5">
                    <Avatar name={item.actor?.name ?? "سیستم"} color={item.actor?.avatarColor} size="xs" />
                    <div className="min-w-0">
                      <p className="text-[12px] leading-5 text-foreground-soft">
                        <span className="font-medium text-foreground">{item.actor?.name ?? "سیستم"}</span>{" "}
                        {describeActivity(item.type, item.data as Record<string, unknown>)}
                      </p>
                      <p className="text-[10px] text-muted">{formatRelative(item.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {data.finance ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <StatCard label="ارزش قراردادهای فعال" value={formatMoney(data.finance.revenue, ctx.organization.currency, true)} icon={<Wallet />} tone="success" hint="مجموع ارزش قرارداد پروژه‌ها" />
          <StatCard label="هزینه ثبت‌شده" value={formatMoney(data.finance.cost, ctx.organization.currency, true)} icon={<Wallet />} tone="danger" hint="دستمزد + هزینه‌های تأییدشده" />
          <StatCard label="هزینه‌های در انتظار تأیید" value={formatMoney(data.finance.pendingExpenses, ctx.organization.currency, true)} icon={<BadgeCheck />} tone="warning" hint="پس از تأیید در گزارش سود لحاظ می‌شوند" />
        </div>
      ) : null}

      <div className="mt-5">
        <SectionHeader title="تسک‌های نزدیک به مهلت" description="بر اساس مهلت در هفت روز آینده" />
        {data.upcomingTasks.length === 0 ? (
          <EmptyState compact icon={<CalendarClock />} title="تسک نزدیک به مهلت نیست" description="تسک‌های دارای مهلت هفت روز آینده اینجا نمایش داده می‌شوند." />
        ) : (
          <Card>
            <div className="divide-y divide-border">
              {data.upcomingTasks.map((task) => {
                const status = TASK_STATUS_META[task.status.category];
                return (
                  <Link key={task.id} href={`/tasks/${task.id}`} className="flex flex-wrap items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface-2">
                    <span className="size-2 rounded-full" style={{ backgroundColor: task.project.color }} aria-hidden />
                    <span className="min-w-40 flex-1 truncate text-[12.5px] font-medium">{task.title}</span>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <span className="text-[11px] text-muted">{task.project.name}</span>
                    {task.assignee ? <Avatar name={task.assignee.name} color={task.assignee.avatarColor} size="xs" /> : null}
                    <span className="tnum w-24 text-end text-[11px] text-muted">{formatJalali(task.dueDate, "medium")}</span>
                  </Link>
                );
              })}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "صبح‌ بخیر";
  if (hour < 18) return "وقت‌ بخیر";
  return "شب بخیر";
}
