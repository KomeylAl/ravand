import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CalendarClock, Gauge, TrendingUp, Wallet } from "lucide-react";
import { requireOrgContext, can } from "@/server/auth/context";
import { getExecutiveReport } from "@/server/services/reports";
import { PermissionDenied } from "@/components/ui/states";
import { PageHeader, StatCard } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle, SectionHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { TrendBars } from "@/components/charts";
import { formatMoney, formatPercent, formatHours } from "@/lib/format";
import { formatJalali, faNum, deadlineLabel } from "@/lib/jalali";
import { APPROVAL_STATUS_META, HEALTH_META, PROJECT_STATUS_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "گزارش‌ها" };

export default async function ReportsPage() {
  const ctx = await requireOrgContext();
  if (!can(ctx, "report.view")) {
    return <PermissionDenied message="دسترسی به گزارش‌ها برای نقش شما فعال نیست." />;
  }
  const report = await getExecutiveReport(ctx);
  const now = new Date();
  const activeProjects = report.projects.filter((row) => row.project.status !== "COMPLETED");
  const overdueTotal = report.projects.reduce((sum, row) => sum + row.overdue, 0);
  const completionRate =
    report.projects.reduce((sum, row) => sum + row.total, 0) > 0
      ? Math.round(
          (report.projects.reduce((sum, row) => sum + row.done, 0) /
            report.projects.reduce((sum, row) => sum + row.total, 0)) *
            100,
        )
      : 0;

  const workloadTop = [...report.workload.members]
    .sort((a, b) => b.utilization - a.utilization)
    .slice(0, 6)
    .map((member) => ({
      label: member.member.name,
      value: Math.round(member.utilization),
      color: member.utilization > 100 ? "#ef4444" : member.utilization > 85 ? "#f59e0b" : "#0d9488",
      hint: `${formatHours(member.assignedMinutes)} از ${formatHours(member.capacityMinutes)} ظرفیت`,
    }));

  const approvalEntries = Object.entries(report.approvals);

  return (
    <div className="mx-auto w-full max-w-[1300px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="گزارش اجرایی"
        description={`تصویر کلی ${faNum(report.projects.length)} پروژه · ${formatJalali(now, "full")}`}
        actions={
          <Badge tone="outline">
            <CalendarClock className="size-3" />
            به‌روزرسانی خودکار از داده‌های زنده
          </Badge>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="پروژه‌های فعال" value={faNum(activeProjects.length)} hint={`${faNum(report.projects.length)} پروژه در گزارش`} icon={<Gauge />} tone="primary" />
        <StatCard label="نرخ تکمیل تسک‌ها" value={formatPercent(completionRate)} hint={`${faNum(overdueTotal)} تسک معوق`} icon={<TrendingUp />} tone={overdueTotal > 0 ? "warning" : "success"} />
        <StatCard label="مراحل تکمیل‌شده" value={`${faNum(report.milestones.completed)}/${faNum(report.milestones.total)}`} hint={report.milestones.late > 0 ? `${faNum(report.milestones.late)} مرحله دیرتر از مهلت` : "بدون تأخیر در مراحل تکمیل‌شده"} icon={<BadgeCheck />} tone={report.milestones.late > 0 ? "warning" : "success"} />
        {report.financeVisible ? (
          <StatCard label="سود تخمینی پرتفوی" value={formatMoney(report.totals.profit)} hint={report.totals.marginPercent !== null ? `حاشیه سود ${formatPercent(report.totals.marginPercent)}` : "داده درآمد کامل نیست"} icon={<Wallet />} tone={report.totals.profit >= 0 ? "success" : "danger"} />
        ) : (
          <StatCard label="کارهای باز" value={faNum(report.projects.reduce((sum, r) => sum + r.total - r.done, 0))} hint="دسترسی مالی برای شما فعال نیست" icon={<BadgeCheck />} tone="info" />
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>عملکرد پروژه‌ها</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="border-b border-border text-start text-[10.5px] text-muted">
                  <th className="py-2 pe-2 text-start font-medium">پروژه</th>
                  <th className="py-2 pe-2 text-start font-medium">وضعیت</th>
                  <th className="py-2 pe-2 text-start font-medium">سلامت</th>
                  <th className="py-2 pe-2 text-start font-medium">پیشرفت</th>
                  <th className="py-2 pe-2 text-start font-medium">معوق</th>
                  {report.financeVisible ? <th className="py-2 pe-2 text-start font-medium">حاشیه سود</th> : null}
                  <th className="py-2 text-start font-medium">مهلت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.projects.map((row) => {
                  const deadline = deadlineLabel(row.project.dueDate);
                  return (
                    <tr key={row.project.id} className="align-middle">
                      <td className="py-2.5 pe-2">
                        <Link href={`/projects/${row.project.id}`} className="flex items-center gap-2 hover:text-primary-strong">
                          <span className="size-2 rounded-full" style={{ backgroundColor: row.project.color }} />
                          <span className="truncate font-medium">{row.project.name}</span>
                        </Link>
                        <span className="block text-[10px] text-muted">{row.project.client?.name ?? "بدون مشتری"}</span>
                      </td>
                      <td className="py-2.5 pe-2">
                        <Badge tone={PROJECT_STATUS_META[row.project.status].tone}>{PROJECT_STATUS_META[row.project.status].label}</Badge>
                      </td>
                      <td className="py-2.5 pe-2">
                        <Badge tone={HEALTH_META[row.project.health].tone}>{HEALTH_META[row.project.health].label}</Badge>
                      </td>
                      <td className="w-28 py-2.5 pe-2">
                        <div className="flex items-center gap-1.5">
                          <Progress value={row.progress} tone={row.progress >= 70 ? "success" : "primary"} />
                          <span className="tnum text-[10.5px] text-muted">{faNum(row.progress)}٪</span>
                        </div>
                        <span className="text-[10px] text-muted">{faNum(row.done)} از {faNum(row.total)}</span>
                      </td>
                      <td className="py-2.5 pe-2">
                        <span className={row.overdue > 0 ? "tnum font-medium text-danger" : "tnum text-muted"}>{faNum(row.overdue)}</span>
                      </td>
                      {report.financeVisible ? (
                        <td className="py-2.5 pe-2">
                          <span className="tnum">{row.profitability.marginPercent !== null ? formatPercent(row.profitability.marginPercent) : "—"}</span>
                          <span className="block text-[10px] text-muted">{formatMoney(row.profitability.profit, row.project.currency, true)}</span>
                        </td>
                      ) : null}
                      <td className="py-2.5">
                        <span className="text-[11px]">{row.project.dueDate ? formatJalali(row.project.dueDate, "medium") : "—"}</span>
                        {deadline ? <span className={`block text-[10px] ${deadline.tone === "danger" ? "text-danger" : "text-muted"}`}>{deadline.text}</span> : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>جریان تسک‌ها (۸ هفته)</CardTitle>
          </CardHeader>
          <CardContent>
            <TrendBars
              ariaLabel="نمودار تسک‌های ایجاد و تکمیل‌شده در هفته‌های گذشته"
              points={report.weeks.map((week) => ({
                label: formatJalali(week.start, "dayMonth", "UTC"),
                value: week.completed,
                highlight: week === report.weeks[report.weeks.length - 1],
              }))}
            />
            <div className="mt-4 space-y-1.5">
              {report.weeks.slice(-4).map((week) => (
                <div key={week.start.toISOString()} className="flex items-center justify-between text-[11px]">
                  <span className="text-muted">هفته {formatJalali(week.start, "dayMonth", "UTC")}</span>
                  <span className="tnum">
                    <span className="text-muted">ایجاد {faNum(week.created)}</span>
                    <span className="mx-1 text-border-strong">|</span>
                    <span className="text-success">تکمیل {faNum(week.completed)}</span>
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>بار کاری نفرات</CardTitle>
          </CardHeader>
          <CardContent>
            {workloadTop.length === 0 ? (
              <p className="text-[12px] text-muted">تسک باز واگذارشده‌ای وجود ندارد.</p>
            ) : (
              <ul className="space-y-3">
                {workloadTop.map((item) => (
                  <li key={item.label}>
                    <div className="mb-1 flex items-center justify-between text-[11.5px]">
                      <span className="text-foreground-soft">{item.label}</span>
                      <span className="tnum text-muted">{faNum(item.value)}٪</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, item.value)}%`, backgroundColor: item.color }} />
                    </div>
                    <p className="mt-0.5 text-[10px] text-muted">{item.hint}</p>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/workload" className="mt-3 inline-block text-[11.5px] text-primary-strong hover:underline">
              نمای کامل ظرفیت تیم
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>مراحل پیش‌رو</CardTitle>
          </CardHeader>
          <CardContent>
            {report.milestones.upcoming.length === 0 ? (
              <p className="text-[12px] text-muted">مرحله‌ای با مهلت آینده ثبت نشده است.</p>
            ) : (
              <ul className="space-y-2">
                {report.milestones.upcoming.map((milestone) => {
                  const deadline = deadlineLabel(milestone.dueDate);
                  return (
                    <li key={milestone.id} className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="min-w-0 truncate">{milestone.name}</span>
                      <span className={deadline?.tone === "danger" ? "shrink-0 text-[10px] text-danger" : "shrink-0 text-[10px] text-muted"}>
                        {formatJalali(milestone.dueDate, "medium")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>وضعیت تأییدها</CardTitle>
          </CardHeader>
          <CardContent>
            {approvalEntries.length === 0 ? (
              <p className="text-[12px] text-muted">تأییدی ثبت نشده است.</p>
            ) : (
              <ul className="space-y-2">
                {approvalEntries.map(([status, count]) => {
                  const meta = APPROVAL_STATUS_META[status as keyof typeof APPROVAL_STATUS_META];
                  return (
                    <li key={status} className="flex items-center justify-between text-[12px]">
                      <Badge tone={meta?.tone ?? "neutral"}>{meta?.label ?? status}</Badge>
                      <span className="tnum font-medium">{faNum(count)}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {report.financeVisible ? (
        <Card className="mt-4">
          <CardHeader>
            <SectionHeader title="خلاصه مالی" description="محاسبه بر اساس ارزش قرارداد، نرخ ساعتی تنظیمات سازمان، زمان ثبت‌شده و هزینه‌های تأییدشده." action={null} />
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            <FinanceStat label="درآمد قراردادها" value={formatMoney(report.totals.revenue)} />
            <FinanceStat label="هزینه واقعی" value={formatMoney(report.totals.cost)} />
            <FinanceStat label="سود" value={formatMoney(report.totals.profit)} tone={report.totals.profit >= 0 ? "success" : "danger"} />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

function FinanceStat({ label, value, tone }: { label: string; value: string; tone?: "success" | "danger" }) {
  return (
    <div className="rounded-md border border-border bg-surface-2 p-3">
      <p className="text-[11px] text-muted">{label}</p>
      <p className={`tnum mt-1 text-[15px] font-semibold ${tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-foreground"}`}>{value}</p>
    </div>
  );
}
