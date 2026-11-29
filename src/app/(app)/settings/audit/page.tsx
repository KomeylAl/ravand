import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ShieldCheck } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { formatDateTime, formatRelative, faNum } from "@/lib/jalali";

export const instant = false;

export const metadata: Metadata = { title: "رویدادها و امنیت" };

const ACTION_LABELS: Record<string, { label: string; tone: "neutral" | "success" | "warning" | "danger" | "info" }> = {
  "profile.update": { label: "به‌روزرسانی پروفایل", tone: "info" },
  "profile.password_change": { label: "تغییر رمز عبور", tone: "warning" },
  "organization.settings.updated": { label: "تغییر تنظیمات سازمان", tone: "warning" },
  "integration.api_key.created": { label: "ساخت کلید API", tone: "info" },
  "integration.api_key.revoked": { label: "ابطال کلید API", tone: "danger" },
  "integration.webhook.created": { label: "ثبت وبهوک", tone: "info" },
  "integration.webhook.deleted": { label: "حذف وبهوک", tone: "danger" },
  auth_login: { label: "ورود", tone: "success" },
  auth_logout: { label: "خروج", tone: "neutral" },
  login_failed: { label: "ورود ناموفق", tone: "danger" },
};

export default async function AuditSettingsPage({ searchParams }: { searchParams: Promise<{ action?: string }> }) {
  const ctx = await requireOrgContext();
  if (!can(ctx, "audit.view")) {
    return <PermissionDenied message="گزارش حسابرسی فقط برای نقش‌های مجاز سازمان قابل مشاهده است." />;
  }
  const params = await searchParams;

  const [logs, sessions] = await Promise.all([
    db.auditLog.findMany({
      where: {
        organizationId: ctx.organization.id,
        ...(params.action ? { action: { contains: params.action } } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { actor: { select: { name: true, email: true } } },
    }),
    db.session.findMany({
      where: { userId: ctx.user.id, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Activity className="size-4 text-muted" />
              گزارش حسابرسی سازمان
            </CardTitle>
            <p className="mt-0.5 text-[11px] text-muted">آخرین {faNum(logs.length)} رویداد ثبت‌شده در این سازمان؛ فقط برای نقش‌های مجاز قابل مشاهده است.</p>
          </div>
          <form action="/settings/audit" className="flex items-center gap-1.5">
            <select
              name="action"
              defaultValue={params.action ?? ""}
              className="h-8 rounded-md border border-border-strong bg-surface px-2 text-[11.5px] focus:border-primary focus:outline-none"
            >
              <option value="">همه رخدادها</option>
              <option value="organization">تنظیمات سازمان</option>
              <option value="integration">اتصال‌ها</option>
              <option value="profile">پروفایل</option>
              <option value="login">ورود</option>
            </select>
            <button type="submit" className="h-8 rounded-md border border-border-strong bg-surface-3 px-2.5 text-[11.5px] hover:border-primary">
              فیلتر
            </button>
          </form>
        </CardHeader>
        <CardContent className="p-0">
          {logs.length === 0 ? (
            <div className="p-5">
              <EmptyState compact title="رویدادی ثبت نشده" description="تغییرات حساس سازمان اینجا ثبت می‌شوند." />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {logs.map((log) => {
                const meta = ACTION_LABELS[log.action];
                return (
                  <li key={log.id} className="flex flex-wrap items-start gap-2.5 px-5 py-2.5">
                    <Badge tone={meta?.tone ?? "outline"}>{meta?.label ?? log.action}</Badge>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11.5px] text-foreground-soft">
                        {log.actor?.name ?? "سیستم"} {log.entityId ? <span className="text-muted">· {log.entityType}</span> : null}
                      </span>
                      <span className="block text-[10px] text-muted">
                        {log.ip ? `${log.ip} · ` : ""}
                        {log.userAgent ? `${log.userAgent.slice(0, 60)} …` : "بدون جزئیات کلاینت"}
                      </span>
                    </span>
                    <span className="text-[10px] text-muted" title={formatDateTime(log.createdAt)}>{formatRelative(log.createdAt)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-muted" />
            نشست‌های فعال من
          </CardTitle>
          <p className="text-[11px] text-muted">نشست‌ها به‌صورت سمت سرور نگهداری می‌شوند؛ توکن خام در دیتابیس ذخیره نمی‌شود.</p>
        </CardHeader>
        <CardContent className="space-y-2">
          {sessions.map((session) => (
            <div key={session.id} className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface-2 px-2.5 py-2 text-[11px]">
              <Badge tone={session.expiresAt > new Date() ? "success" : "neutral"}>فعال</Badge>
              <span className="min-w-0 flex-1 truncate text-muted">
                {session.ip ?? "IP نامشخص"} · {session.userAgent?.slice(0, 50) ?? "کلاینت نامشخص"}
              </span>
              <span className="text-[10px] text-muted">شروع {formatRelative(session.createdAt)}</span>
            </div>
          ))}
          <p className="pt-1 text-[10.5px] leading-5 text-muted">
            برای بستن سایر نشست‌ها، رمز عبور خود را از <Link href="/settings/profile" className="text-primary-strong hover:underline">صفحه پروفایل</Link> تغییر دهید.
            کوکی‌های نشست HttpOnly و SameSite هستند و در مرورگر قابل خواندن توسط اسکریپت نیستند.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
