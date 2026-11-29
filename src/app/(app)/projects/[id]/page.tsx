import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Clock, ListChecks, Target, Wallet } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { getProjectOverview } from "@/server/services/projects";
import { refreshProjectHealthAction } from "@/server/actions/projects";
import { StatCard } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Avatar } from "@/components/ui/avatar";
import { ActionButton } from "@/components/app/action-button";
import { RefreshCw } from "lucide-react";
import { formatJalali, formatRelative, faNum, deadlineLabel } from "@/lib/jalali";
import { formatMoney, formatMinutes } from "@/lib/format";
import { MILESTONE_STATUS_META, ROLE_META } from "@/lib/labels";
import { describeActivity } from "@/lib/activity-format";
import { isAuthorizationError } from "@/lib/errors";

export const instant = false;

export const metadata: Metadata = { title: "نمای کلی پروژه" };

export default async function ProjectOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();
  let overview;
  try {
    overview = await getProjectOverview(ctx, id);
  } catch (error) {
    if (isAuthorizationError(error)) return null;
    throw error;
  }
  const { project, stats, latestActivity, canEdit } = overview;
  const now = new Date();

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="پیشرفت" value={`${faNum(stats.progress)}٪`} hint={`${faNum(stats.done)} از ${faNum(stats.total)} تسک`} icon={<Target />} tone="primary" />
        <StatCard label="تسک‌های معوق" value={faNum(stats.overdue)} hint="بدون احتساب تسک‌های تکمیل‌شده" icon={<Clock />} tone={stats.overdue ? "danger" : "success"} />
        <StatCard label="تأییدهای در انتظار" value={faNum(stats.pendingApprovals)} hint="در انتظار پاسخ مشتری" icon={<BadgeCheck />} tone="warning" href={`/projects/${id}/approvals`} />
        <StatCard label="زمان ثبت‌شده" value={formatMinutes(stats.minutes)} hint="مجموع تایم‌شیٹ پروژه" icon={<ListChecks />} tone="info" href={`/projects/${id}/finance`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>وضعیت کلی</CardTitle>
            {canEdit ? (
              <ActionButton action={refreshProjectHealthAction} id={project.id} variant="secondary" icon={<RefreshCw className="size-4" />}>
                بازمحاسبه سلامت
              </ActionButton>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11.5px] text-muted">
                <span>پیشرفت بر اساس تسک‌های تکمیل‌شده</span>
                <span className="tnum">{faNum(stats.progress)}٪</span>
              </div>
              <Progress value={stats.progress} tone={stats.overdue ? "warning" : "success"} />
            </div>
            <dl className="grid grid-cols-2 gap-3 text-[12px] sm:grid-cols-4">
              <div className="rounded-md bg-surface-2 p-2.5">
                <dt className="text-muted">وضعیت</dt>
                <dd className="mt-0.5 font-medium">{PROJECT_STATUS_LABEL(project.status)}</dd>
              </div>
              <div className="rounded-md bg-surface-2 p-2.5">
                <dt className="text-muted">شروع</dt>
                <dd className="tnum mt-0.5">{formatJalali(project.startDate, "medium")}</dd>
              </div>
              <div className="rounded-md bg-surface-2 p-2.5">
                <dt className="text-muted">مهلت</dt>
                <dd className="tnum mt-0.5">{formatJalali(project.dueDate, "medium")}</dd>
              </div>
              <div className="rounded-md bg-surface-2 p-2.5">
                <dt className="text-muted">باقی‌مانده</dt>
                <dd className="mt-0.5">{deadlineLabel(project.dueDate, now).text}</dd>
              </div>
            </dl>
            <div className="rounded-md border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[12.5px] font-semibold">مراحل پروژه</h3>
                <Link href={`/projects/${id}/milestones`} className="text-[11.5px] text-primary hover:underline">
                  همه مراحل
                </Link>
              </div>
              {project.milestones.length === 0 ? (
                <p className="mt-2 text-[12px] text-muted">مرحله‌ای ثبت نشده است.</p>
              ) : (
                <ul className="mt-2 divide-y divide-border">
                  {project.milestones.slice(0, 4).map((milestone) => {
                    const meta = MILESTONE_STATUS_META[milestone.status];
                    return (
                      <li key={milestone.id} className="flex items-center justify-between gap-2 py-2">
                        <span className="truncate text-[12px]">{milestone.name}</span>
                        <span className="flex items-center gap-2">
                          <span className="tnum text-[11px] text-muted">{formatJalali(milestone.dueDate, "medium")}</span>
                          <Badge tone={meta.tone}>{meta.label}</Badge>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>اعضای تیم</CardTitle>
              <span className="text-[11px] text-muted">{faNum(project.members.length)} نفر</span>
            </CardHeader>
            <CardContent className="space-y-2">
              {project.members.length === 0 ? (
                <p className="text-[12px] text-muted">عضوی به این پروژه اضافه نشده است.</p>
              ) : (
                project.members.map((member) => (
                  <div key={member.id} className="flex items-center gap-2">
                    <Avatar name={member.user.name} color={member.user.avatarColor} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium">{member.user.name}</p>
                      <p className="truncate text-[10.5px] text-muted">{member.user.jobTitle ?? ROLE_META[ctx.role].label}</p>
                    </div>
                    <span className="text-[10px] text-muted">{member.role === "MANAGER" ? "مدیر" : "عضو"}</span>
                  </div>
                ))
              )}
              {project.client ? (
                <div className="mt-2 rounded-md bg-surface-2 px-2.5 py-2 text-[11.5px]">
                  <span className="text-muted">مشتری: </span>
                  <Link href={`/clients/${project.client.id}`} className="font-medium text-primary hover:underline">
                    {project.client.name}
                  </Link>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {can(ctx, "finance.view") ? (
            <Card>
              <CardHeader>
                <CardTitle>خلاصه مالی</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-[12px]">
                <div className="flex items-center justify-between">
                  <span className="text-muted">ارزش قرارداد</span>
                  <span className="tnum font-medium">{formatMoney(project.contractValue, project.currency, true)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted">هزینه تأییدشده</span>
                  <span className="tnum font-medium">{formatMoney(stats.approvedExpenses, project.currency, true)}</span>
                </div>
                <Button asChild variant="secondary" size="sm" className="mt-2 w-full">
                  <Link href={`/projects/${id}/finance`}>
                    <Wallet className="size-4" />
                    گزارش مالی پروژه
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>فعالیت‌های پروژه</CardTitle>
        </CardHeader>
        <CardContent>
          {latestActivity.length === 0 ? (
            <p className="py-6 text-center text-[12.5px] text-muted">هنوز فعالیتی ثبت نشده است.</p>
          ) : (
            <ul className="space-y-3">
              {latestActivity.map((item) => (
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
  );
}

function PROJECT_STATUS_LABEL(status: string) {
  const map: Record<string, string> = {
    PLANNING: "برنامه‌ریزی",
    ACTIVE: "فعال",
    ON_HOLD: "متوقف",
    COMPLETED: "تکمیل‌شده",
    ARCHIVED: "بایگانی‌شده",
  };
  return map[status] ?? status;
}
