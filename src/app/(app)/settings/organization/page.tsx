import type { Metadata } from "next";
import { can, requireOrgContext } from "@/server/auth/context";
import { readSettings } from "@/server/services/organizations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { OrganizationForm } from "@/components/app/organization-form";
import { Badge } from "@/components/ui/badge";

export const instant = false;

export const metadata: Metadata = { title: "تنظیمات سازمان" };

export default async function OrganizationSettingsPage() {
  const ctx = await requireOrgContext();
  const settings = readSettings(ctx.organization.settings);
  const editable = can(ctx, "org.update");

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>اطلاعات و ماژول‌ها</CardTitle>
          <Badge tone={editable ? "success" : "neutral"}>{editable ? "قابل ویرایش" : "فقط مشاهده"}</Badge>
        </CardHeader>
        <CardContent>
          {editable ? (
            <OrganizationForm
              name={ctx.organization.name}
              timezone={ctx.organization.timezone}
              currency={ctx.organization.currency}
              locale={ctx.organization.locale}
              calendarSystem={ctx.organization.calendarSystem}
              workingDays={ctx.organization.workingDays}
              workdayStart={ctx.organization.workdayStart}
              workdayEnd={ctx.organization.workdayEnd}
              settings={{
                ai: settings.ai,
                clientPortal: settings.clientPortal,
                finance: settings.finance,
                timeTracking: settings.timeTracking,
                gantt: settings.gantt,
                integrations: settings.integrations,
              }}
            />
          ) : (
            <div className="space-y-2 text-[12.5px] text-foreground-soft">
              <p>تنظیمات سازمان فقط برای مالک و مدیر قابل تغییر است.</p>
              <p className="text-muted">
                نام: {ctx.organization.name} · واحد پول: {ctx.organization.currency} · تقویم:{" "}
                {ctx.organization.calendarSystem === "jalali" ? "شمسی" : "میلادی"}
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>نرخ‌ها و آستانه ریسک</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-[12px] sm:grid-cols-2">
          <Info label="نرخ ساعتی نیروی انسانی" value={`${settings.laborHourlyRate.toLocaleString("fa-IR")} تومان`} />
          <Info label="آستانه تسک معوق برای ریسک" value={`${settings.riskThresholds.overdueTasks} تسک`} />
          <Info label="آستانه اشباع ظرفیت" value={`${settings.riskThresholds.utilization}٪`} />
          <Info label="سن مجاز تأیید در انتظار" value={`${settings.riskThresholds.approvalAgeDays} روز`} />
        </CardContent>
      </Card>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-surface-2 p-2.5">
      <p className="text-[10.5px] text-muted">{label}</p>
      <p className="mt-0.5 font-medium text-foreground">{value}</p>
    </div>
  );
}
