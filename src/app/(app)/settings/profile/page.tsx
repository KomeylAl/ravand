import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireOrgContext } from "@/server/auth/context";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ProfileForm, PasswordForm } from "@/components/app/profile-forms";
import { ROLE_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "پروفایل" };

export default async function ProfileSettingsPage() {
  const ctx = await requireOrgContext();
  const credentials = await db.user.findUnique({
    where: { id: ctx.user.id },
    select: { passwordHash: true },
  });
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-5">
          <Avatar name={ctx.user.name} color={ctx.user.avatarColor} size="lg" />
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold">{ctx.user.name}</h2>
            <p className="text-[11.5px] text-muted">{ctx.user.email}</p>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-muted">
              <Badge tone={ROLE_META[ctx.role].tone}>{ROLE_META[ctx.role].label}</Badge>
              <span>در {ctx.organization.name}</span>
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>اطلاعات پروفایل</CardTitle>
        </CardHeader>
        <CardContent>
          <ProfileForm
            name={ctx.user.name}
            jobTitle={ctx.user.jobTitle}
            phone={null}
            timezone={ctx.user.timezone}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>امنیت حساب</CardTitle>
          <p className="text-[11.5px] text-muted">پس از تغییر رمز، سایر نشست‌های فعال بسته می‌شوند.</p>
        </CardHeader>
        <CardContent>
          <PasswordForm hasPassword={Boolean(credentials?.passwordHash)} />
        </CardContent>
      </Card>
    </div>
  );
}
