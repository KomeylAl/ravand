import type { Metadata } from "next";
import Link from "next/link";
import { Bot, Coins, Database, ShieldCheck } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { getAiOverview, listConversations } from "@/server/services/ai";
import { readSettings } from "@/server/services/organizations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AiModuleToggle } from "@/components/app/ai-module-toggle";
import { formatNumber } from "@/lib/format";
import { faNum, formatRelative } from "@/lib/jalali";

export const instant = false;

export const metadata: Metadata = { title: "تنظیمات هوش مصنوعی" };

export default async function AiSettingsPage() {
  const ctx = await requireOrgContext();
  const settings = readSettings(ctx.organization.settings);
  const overview = await getAiOverview(ctx);
  const conversations = await listConversations(ctx);
  const usage = overview.usage;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="size-4 text-muted" />
            وضعیت ارائه‌دهنده
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={overview.status.configured ? "success" : "warning"} dot={overview.status.configured ? "#10b981" : "#f59e0b"}>
              {overview.status.configured ? "متصل" : "متصل نیست"}
            </Badge>
            <span className="text-[12px] text-muted">
              {overview.status.configured
                ? `${overview.status.provider} · مدل ${overview.status.model}`
                : "در حال حاضر پاسخ‌ها از موتور قواعد قطعی داخلی ساخته می‌شوند و به‌وضوح برچسب‌گذاری می‌شوند."}
            </span>
          </div>
          <div className="rounded-md border border-border bg-surface-2 p-3 text-[11.5px] leading-6 text-muted">
            <p className="font-medium text-foreground-soft">پیکربندی از طریق متغیرهای محیطی (سمت سرور):</p>
            <code dir="ltr" className="mt-1 block text-[10.5px]">AI_PROVIDER, AI_API_KEY, AI_MODEL, AI_BASE_URL, AI_TIMEOUT_MS</code>
            <p className="mt-1">کلیدها هرگز در دیتابیس یا مرورگر ذخیره نمی‌شوند. هر درخواست فقط زمینه داده‌های مجاز همین سازمان را دریافت می‌کند.</p>
          </div>
          {can(ctx, "org.update") ? (
            <AiModuleToggle
              enabled={settings.ai}
              organization={{
                name: ctx.organization.name,
                timezone: ctx.organization.timezone,
                currency: ctx.organization.currency,
                locale: ctx.organization.locale,
                calendarSystem: ctx.organization.calendarSystem,
                workingDays: ctx.organization.workingDays,
                workdayStart: ctx.organization.workdayStart,
                workdayEnd: ctx.organization.workdayEnd,
              }}
              settings={{
                clientPortal: settings.clientPortal,
                finance: settings.finance,
                timeTracking: settings.timeTracking,
                gantt: settings.gantt,
                integrations: settings.integrations,
                ai: settings.ai,
              }}
            />
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-3">
        <Metric icon={<Coins />} label="فراخوانی ۳۰ روز" value={faNum(usage.calls)} hint={`${faNum(usage.failed)} خطا`} />
        <Metric icon={<Database />} label="توکن ورودی" value={formatNumber(usage.promptTokens, 0)} hint="از دیتابیس مصرف" />
        <Metric icon={<ShieldCheck />} label="توکن خروجی" value={formatNumber(usage.completionTokens, 0)} hint="زمینه محدود به سازمان" />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>گفتگوهای من</CardTitle>
          <Link href="/ai" className="text-[11.5px] text-primary-strong hover:underline">رفتن به دستیار</Link>
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {conversations.length === 0 ? (
            <p className="px-5 py-4 text-[12px] text-muted">گفتگویی ثبت نشده است.</p>
          ) : (
            conversations.slice(0, 8).map((conversation) => (
              <Link key={conversation.id} href={`/ai?c=${conversation.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-surface-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium">{conversation.title}</span>
                  <span className="block truncate text-[10px] text-muted">
                    {conversation.project?.name ?? "کل سازمان"} · {formatRelative(conversation.updatedAt)}
                  </span>
                </span>
                <span className="max-w-56 truncate text-[10px] text-muted">{conversation.messages[0]?.content}</span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>اصول اجرایی</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-[11.5px] leading-6 text-muted">
          <p>· همه محاسبات (سلامت، سودآوری، ظرفیت) کد قطعی هستند و به مدل زبانی سپرده نمی‌شوند.</p>
          <p>· پاسخ‌دهنده فقط به داده پروژه‌ها و سازمان جاری دسترسی دارد؛ سازمان دیگر هرگز در زمینه قرار نمی‌گیرد.</p>
          <p>· پیش‌نویس برنامه تا تأیید صریح کاربر چیزی در دیتابیس نمی‌نویسد و در صورت خطا موفقیت جعلی گزارش نمی‌شود.</p>
          <p>· نرخ استفاده و خطاها در همین صفحه ثبت و قابل پایش است.</p>
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted [&_svg]:size-3.5">
          {icon}
          <span className="text-[11px]">{label}</span>
        </div>
        <p className="tnum mt-2 text-[18px] font-bold">{value}</p>
        <p className="text-[10px] text-muted">{hint}</p>
      </CardContent>
    </Card>
  );
}
