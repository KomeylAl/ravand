import type { Metadata } from "next";
import { Mail, ShieldAlert, Trash2 } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { listMembers } from "@/server/services/organizations";
import { listClients } from "@/server/services/clients";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { PermissionDenied } from "@/components/ui/states";
import { DialogForm } from "@/components/app/dialog-form";
import { ActionButton } from "@/components/app/action-button";
import { InviteMember } from "@/components/app/invite-member";
import { removeMemberAction, revokeInvitationAction, updateMemberAction } from "@/server/actions/organizations";
import { MEMBERSHIP_STATUS_META, ROLE_META } from "@/lib/labels";
import { formatJalali, faNum } from "@/lib/jalali";

export const instant = false;

export const metadata: Metadata = { title: "اعضا و دعوت‌ها" };

function daysUntilExpiry(date: Date) {
  return Math.max(0, Math.ceil((date.getTime() - Date.now()) / 86_400_000));
}

export default async function MembersSettingsPage({ searchParams }: { searchParams: Promise<{ invite?: string; client?: string }> }) {
  const ctx = await requireOrgContext();
  if (!can(ctx, "member.view")) {
    return <PermissionDenied message="مدیریت اعضا فقط برای نقش‌های مجاز سازمان قابل انجام است." />;
  }
  const params = await searchParams;
  const [{ members, pending }, clients] = await Promise.all([listMembers(ctx), listClients(ctx)]);
  const inviteEnabled = can(ctx, "member.invite");
  const manageEnabled = can(ctx, "member.update");
  const removeEnabled = can(ctx, "member.remove");
  const active = members.filter((m) => m.status === "ACTIVE");
  const suspended = members.filter((m) => m.status === "SUSPENDED");

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>اعضای سازمان ({faNum(active.length)})</CardTitle>
            <p className="mt-0.5 text-[11px] text-muted">نقش‌ها از سمت سرور اعمال می‌شوند؛ اطلاعات نقش ارسالی از کلاینت هرگز مبنای دسترسی نیست.</p>
          </div>
          {inviteEnabled ? (
            <InviteMember
              key={params.invite === "1" ? "auto-open" : "idle"}
              clients={clients.map((c) => ({ id: c.id, name: c.name }))}
              autoOpen={params.invite === "1"}
              autoOpenCloseHref="/settings/members"
            />
          ) : null}
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {members.map((member) => {
            const roleMeta = ROLE_META[member.role];
            const statusMeta = MEMBERSHIP_STATUS_META[member.status];
            const isSelf = member.userId === ctx.user.id;
            const isOwner = member.role === "OWNER";
            return (
              <div key={member.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <Avatar name={member.user.name} color={member.user.avatarColor} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium">
                    {member.user.name}
                    {isSelf ? <Badge tone="outline">شما</Badge> : null}
                    <Badge tone={roleMeta.tone}>{roleMeta.label}</Badge>
                    <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                    {member.client ? <Badge tone="neutral">{member.client.name}</Badge> : null}
                  </p>
                  <p className="truncate text-[10.5px] text-muted">
                    {member.user.email}
                    {member.user.jobTitle ? ` · ${member.user.jobTitle}` : ""}
                    {member.capacityHoursPerWeek ? ` · ظرفیت ${faNum(member.capacityHoursPerWeek)} ساعت` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {manageEnabled && !isOwner ? (
                    <DialogForm
                      triggerLabel="مدیریت"
                      triggerVariant="secondary"
                      title={`مدیریت ${member.user.name}`}
                      submitLabel="ذخیره"
                      fields={[
                        {
                          name: "role",
                          label: "نقش",
                          type: "select",
                          options: (["ADMIN", "PROJECT_MANAGER", "TEAM_LEAD", "MEMBER", "CLIENT", "GUEST"] as const).map((value) => ({
                            value,
                            label: ROLE_META[value].label,
                          })),
                          defaultValue: member.role,
                        },
                        {
                          name: "status",
                          label: "وضعیت",
                          type: "select",
                          options: [
                            { value: "ACTIVE", label: "فعال" },
                            { value: "SUSPENDED", label: "معلق" },
                          ],
                          defaultValue: member.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
                        },
                        {
                          name: "clientId",
                          label: "مشتری مرتبط (برای نقش مشتری)",
                          type: "select",
                          options: [{ value: "", label: "بدون مشتری" }, ...clients.map((c) => ({ value: c.id, label: c.name }))],
                          defaultValue: member.clientId ?? "",
                        },
                        { name: "jobTitle", label: "سِمت", type: "text", defaultValue: member.user.jobTitle ?? "" },
                        { name: "capacityHoursPerWeek", label: "ظرفیت هفتگی (ساعت)", type: "number", defaultValue: String(member.capacityHoursPerWeek), min: 0, max: 80 },
                      ]}
                      action={updateMemberAction}
                      hidden={{ membershipId: member.id }}
                    />
                  ) : null}
                  {removeEnabled && !isOwner && !isSelf ? (
                    <ActionButton
                      action={removeMemberAction}
                      id={member.id}
                      variant="ghost"
                      size="icon-sm"
                      iconOnly
                      icon={<Trash2 className="size-3.5" />}
                      title="حذف عضو"
                      confirm={{ title: "حذف عضو", description: `${member.user.name} از سازمان حذف می‌شود.`, confirmLabel: "حذف", tone: "danger" }}
                    />
                  ) : null}
                </div>
              </div>
            );
          })}
          {suspended.length === 0 ? null : (
            <div className="px-5 py-2 text-[10.5px] text-muted">{faNum(suspended.length)} عضو معلق در فهرست بالا.</div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>دعوت‌های در انتظار ({faNum(pending.length)})</CardTitle>
          <ShieldAlert className="size-4 text-muted" />
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {pending.length === 0 ? (
            <p className="px-5 py-4 text-[12px] text-muted">دعوت در انتظاری وجود ندارد.</p>
          ) : (
            pending.map((invitation) => (
              <div key={invitation.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="grid size-8 place-items-center rounded-full bg-surface-3 text-muted">
                  <Mail className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium">
                    <span dir="ltr" className="truncate">{invitation.email}</span>
                    <Badge tone={ROLE_META[invitation.role].tone}>{ROLE_META[invitation.role].label}</Badge>
                  </p>
                  <p className="text-[10.5px] text-muted">
                    دعوت‌کننده: {invitation.invitedBy.name} · انقضا تا {faNum(daysUntilExpiry(invitation.expiresAt))} روز
                  </p>
                </div>
                <span className="text-[10.5px] text-muted">{formatJalali(invitation.createdAt, "medium")}</span>
                {inviteEnabled ? (
                  <ActionButton
                    action={revokeInvitationAction}
                    id={invitation.id}
                    variant="ghost"
                    confirm={{ title: "لغو دعوت", description: "لینک دعوت غیرفعال می‌شود.", confirmLabel: "لغو", tone: "danger" }}
                  >
                    لغو دعوت
                  </ActionButton>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
