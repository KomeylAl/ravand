import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarClock, Layers3, Mail, UserCog, Users } from "lucide-react";
import { requireOrgContext, can } from "@/server/auth/context";
import { getTeam } from "@/server/services/teams";
import { listMembers } from "@/server/services/organizations";
import { AppError } from "@/lib/errors";
import { PermissionDenied } from "@/components/ui/states";
import { PageHeader, StatCard } from "@/components/ui/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { DialogForm } from "@/components/app/dialog-form";
import { ActionButton } from "@/components/app/action-button";
import { deleteTeamAction, removeTeamMemberAction, updateTeamAction } from "@/server/actions/teams";
import { formatJalali, faNum, deadlineLabel } from "@/lib/jalali";
import { HEALTH_META, PROJECT_STATUS_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "جزئیات تیم" };

export default async function TeamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireOrgContext();
  if (!can(ctx, "team.view")) {
    return <PermissionDenied message="مشاهده تیم‌ها برای نقش شما فعال نیست." />;
  }

  let team;
  try {
    team = await getTeam(ctx, id);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }

  const membersData = await listMembers(ctx);
  const people = membersData.members.filter((m) => m.role !== "CLIENT" && m.role !== "GUEST");
  const memberOptions = people.map((m) => ({ value: m.userId, label: m.user.name }));
  const leadId = team.members.find((m) => m.role === "LEAD")?.userId ?? "";
  const lead = team.members.find((m) => m.role === "LEAD")?.user;

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title={team.name}
        breadcrumbs={[{ label: "تیم‌ها", href: "/teams" }, { label: team.name }]}
        meta={
          <>
            <Badge tone="neutral">
              <Users className="size-3" />
              {faNum(team.members.length)} عضو
            </Badge>
            <Badge tone="info">
              <Layers3 className="size-3" />
              {faNum(team.projects.length)} پروژه
            </Badge>
          </>
        }
        description={team.description ?? "توضیحی برای این تیم ثبت نشده است."}
        actions={
          <>
            <Link
              href="/teams"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-[12px] text-foreground-soft transition-colors hover:border-border-strong"
            >
              <ArrowLeft className="size-3.5" />
              همه تیم‌ها
            </Link>
            {can(ctx, "team.update") ? (
              <DialogForm
                triggerLabel="ویرایش تیم"
                title="ویرایش تیم"
                submitLabel="ذخیره تغییرات"
                fields={[
                  { name: "name", label: "نام تیم", type: "text", required: true, defaultValue: team.name },
                  { name: "capacityHoursPerWeek", label: "ظرفیت هفتگی (ساعت)", type: "number", defaultValue: String(team.capacityHoursPerWeek), min: 0, max: 400 },
                  { name: "description", label: "توضیحات", type: "textarea", defaultValue: team.description ?? "", full: true },
                  { name: "leadId", label: "سرگروه", type: "select", options: [{ value: "", label: "بدون سرگروه" }, ...memberOptions], defaultValue: leadId },
                  { name: "color", label: "رنگ تیم", type: "color", defaultValue: team.color },
                  { name: "memberIds", label: "اعضا", type: "checkboxes", options: memberOptions, defaultValue: team.members.map((m) => m.userId), full: true },
                ]}
                action={updateTeamAction}
                hidden={{ id: team.id }}
                wide
              />
            ) : null}
            {can(ctx, "team.delete") ? (
              <ActionButton
                action={deleteTeamAction}
                id={team.id}
                variant="ghost"
                confirm={{ title: "حذف تیم", description: "تیم حذف می‌شود اما تسک‌ها و پروژه‌ها باقی می‌مانند.", confirmLabel: "حذف تیم", tone: "danger" }}
              >
                حذف تیم
              </ActionButton>
            ) : null}
          </>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatCard label="اعضا" value={faNum(team.members.length)} icon={<Users />} />
        <StatCard label="پروژه‌های فعال" value={faNum(team.projects.length)} icon={<Layers3 />} tone="info" />
        <StatCard label="ظرفیت هفتگی" value={`${faNum(team.capacityHoursPerWeek)} ساعت`} icon={<CalendarClock />} tone="primary" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>اعضای تیم</CardTitle>
          </CardHeader>
          <CardContent>
            {team.members.length === 0 ? (
              <p className="text-[12.5px] text-muted">عضوی ندارد.</p>
            ) : (
              <ul className="space-y-2.5">
                {team.members.map((member) => (
                  <li key={member.userId} className="flex items-center gap-2.5">
                    <Avatar name={member.user.name} color={member.user.avatarColor} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-medium text-foreground">
                        {member.user.name}
                        {member.userId === leadId ? <Badge tone="info" className="ms-1.5"><UserCog className="size-3" />سرگروه</Badge> : null}
                      </p>
                      <p className="truncate text-[10.5px] text-muted">{member.user.jobTitle ?? member.user.email}</p>
                    </div>
                    {can(ctx, "team.member.manage") && member.userId !== leadId ? (
                      <ActionButton
                        action={removeTeamMemberAction.bind(null, team.id)}
                        id={member.userId}
                        variant="ghost"
                        size="icon-sm"
                        iconOnly
                        icon={<span className="text-xs">✕</span>}
                        title="حذف از تیم"
                        confirm={{ title: "حذف عضو", description: "این عضو از تیم حذف می‌شود.", confirmLabel: "حذف", tone: "danger" }}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {lead ? (
              <p className="mt-4 flex items-center gap-1.5 border-t border-border pt-3 text-[11px] text-muted">
                <Mail className="size-3" />
                سرگروه: {lead.email}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>پروژه‌های تیم</CardTitle>
          </CardHeader>
          <CardContent>
            {team.projects.length === 0 ? (
              <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-[12.5px] text-muted">
                این تیم هنوز به پروژه‌ای متصل نشده است.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {team.projects.map((project) => {
                  const deadline = deadlineLabel(project.dueDate);
                  return (
                    <li key={project.id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="size-2 rounded-full" style={{ backgroundColor: project.color }} />
                      <Link href={`/projects/${project.id}`} className="min-w-0 flex-1 truncate text-[13px] font-medium hover:text-primary-strong">
                        {project.name}
                      </Link>
                      <Badge tone={PROJECT_STATUS_META[project.status].tone}>{PROJECT_STATUS_META[project.status].label}</Badge>
                      <Badge tone={HEALTH_META[project.health].tone}>{HEALTH_META[project.health].label}</Badge>
                      <span className="text-[11px] text-muted">
                        {project.dueDate ? `${formatJalali(project.dueDate, "medium")}${deadline ? ` · ${deadline.text}` : ""}` : "بدون مهلت"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
