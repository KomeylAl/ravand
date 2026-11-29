import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Layers3, Plus, Users } from "lucide-react";
import { requireOrgContext, can } from "@/server/auth/context";
import { listTeams } from "@/server/services/teams";
import { listMembers } from "@/server/services/organizations";
import { PageHeader } from "@/components/ui/page";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AvatarGroup } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { DialogForm } from "@/components/app/dialog-form";
import { createTeamAction } from "@/server/actions/teams";
import { faNum } from "@/lib/jalali";

export const instant = false;

export const metadata: Metadata = { title: "تیم‌ها" };

export default async function TeamsPage() {
  const ctx = await requireOrgContext();
  if (!can(ctx, "team.view")) {
    return <PermissionDenied message="مشاهده تیم‌ها برای نقش شما فعال نیست." />;
  }
  const [teams, membersData] = await Promise.all([listTeams(ctx), listMembers(ctx)]);
  const people = membersData.members.filter((m) => m.role !== "CLIENT" && m.role !== "GUEST");
  const memberOptions = people.map((m) => ({ value: m.userId, label: m.user.name }));

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="تیم‌ها"
        description="تیم‌ها، ظرفیت هفتگی و بار کاری اعضا را مدیریت کنید."
        actions={
          can(ctx, "team.create") ? (
            <DialogForm
              triggerLabel="تیم جدید"
              triggerIcon={<Plus className="size-3.5" />}
              title="ساخت تیم"
              description="اعضای تیم باید از اعضای فعال سازمان باشند."
              submitLabel="ساخت تیم"
              fields={[
                { name: "name", label: "نام تیم", type: "text", required: true },
                { name: "capacityHoursPerWeek", label: "ظرفیت هفتگی (ساعت)", type: "number", defaultValue: "40", min: 0, max: 400 },
                { name: "description", label: "توضیحات", type: "textarea", full: true },
                { name: "leadId", label: "سرگروه", type: "select", options: [{ value: "", label: "بدون سرگروه" }, ...memberOptions] },
                { name: "color", label: "رنگ تیم", type: "color", defaultValue: "#0f766e" },
                { name: "memberIds", label: "اعضا", type: "checkboxes", options: memberOptions, full: true },
              ]}
              action={createTeamAction}
              wide
            />
          ) : null
        }
      />

      {teams.length === 0 ? (
        <EmptyState
          title="هنوز تیمی ساخته نشده است"
          description="با ساخت تیم، اعضا، ظرفیت کاری و پروژه‌ها را سازمان‌دهی کنید."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((team) => (
            <Link key={team.id} href={`/teams/${team.id}`} className="group block">
              <Card className="h-full transition-colors hover:border-border-strong">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="size-2.5 rounded-full" style={{ backgroundColor: team.color }} />
                      <div>
                        <h2 className="text-[14px] font-semibold text-foreground">{team.name}</h2>
                        <p className="text-[11px] text-muted">
                          {faNum(team.memberCount)} عضو · {faNum(team._count.projects)} پروژه
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="size-4 text-muted opacity-0 transition-opacity group-hover:opacity-100" />
                  </div>

                  {team.description ? (
                    <p className="line-clamp-2 text-[12.5px] leading-6 text-muted">{team.description}</p>
                  ) : null}

                  <div>
                    <div className="mb-1 flex items-center justify-between text-[11px]">
                      <span className="text-muted">پیشرفت تسک‌ها</span>
                      <span className="tnum font-medium">{faNum(team.progress)}٪</span>
                    </div>
                    <Progress value={team.progress} tone={team.progress >= 70 ? "success" : team.progress >= 35 ? "primary" : "warning"} />
                  </div>

                  <div className="flex items-center justify-between">
                    <AvatarGroup people={team.members.map((m) => ({ name: m.user.name, color: m.user.avatarColor }))} />
                    <div className="flex items-center gap-1.5">
                      <Badge tone="neutral">
                        <Users className="size-3" />
                        {faNum(team.memberCount)}
                      </Badge>
                      <Badge tone="neutral">
                        <Layers3 className="size-3" />
                        {faNum(team.totalTasks)} تسک
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
