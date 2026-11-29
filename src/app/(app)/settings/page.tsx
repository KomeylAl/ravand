import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Building2, KeyRound, ShieldCheck, Sparkles, UserRound, Users } from "lucide-react";
import { requireOrgContext, can } from "@/server/auth/context";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ROLE_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "تنظیمات" };

const LINKS = [
  { href: "/settings/profile", title: "پروفایل من", description: "نام، سِمت، منطقه زمانی و تغییر رمز عبور.", icon: UserRound, permission: null },
  { href: "/settings/organization", title: "سازمان", description: "نام، واحد پول، تقویم، روزهای کاری و ماژول‌ها.", icon: Building2, permission: "org.update" },
  { href: "/settings/members", title: "اعضا و دعوت‌ها", description: "نقش‌ها، وضعیت اعضا و لینک دعوت.", icon: Users, permission: "member.view" },
  { href: "/settings/notifications", title: "اعلان‌ها", description: "کانال دریافت اعلان برای هر دسته.", icon: Bell, permission: null },
  { href: "/settings/integrations", title: "اتصال‌ها و API", description: "کلیدهای API، وبهوک‌ها و افزونه‌ها.", icon: KeyRound, permission: "org.update" },
  { href: "/settings/ai", title: "هوش مصنوعی", description: "وضعیت ارائه‌دهنده، مصرف و تنظیمات دستیار.", icon: Sparkles, permission: "org.update" },
  { href: "/settings/audit", title: "رویدادها و امنیت", description: "گزارش حسابرسی، نشست‌ها و سیاست‌های امنیتی.", icon: ShieldCheck, permission: "audit.view" },
];

export default async function SettingsPage() {
  const ctx = await requireOrgContext();
  const visible = LINKS.filter((link) => !link.permission || can(ctx, link.permission as never));
  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <p className="text-[11px] text-muted">سازمان فعال</p>
            <h2 className="text-[16px] font-semibold">{ctx.organization.name}</h2>
            <p className="mt-1 flex items-center gap-2 text-[11.5px] text-muted">
              <span>{ctx.organization.slug}</span>
              <Badge tone={ROLE_META[ctx.role].tone}>{ROLE_META[ctx.role].label}</Badge>
              <span>واحد پول: {ctx.organization.currency}</span>
            </p>
          </div>
          <div className="text-[11px] text-muted">
            <p>منطقه زمانی: {ctx.organization.timezone}</p>
            <p>تقویم: {ctx.organization.calendarSystem === "jalali" ? "شمسی" : "میلادی"}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        {visible.map((link) => {
          const Icon = link.icon;
          return (
            <Link key={link.href} href={link.href}>
              <Card className="h-full transition-colors hover:border-border-strong">
                <CardContent className="flex items-start gap-3 p-4">
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-surface-3 text-foreground-soft">
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold">{link.title}</span>
                    <span className="mt-0.5 block text-[11.5px] leading-6 text-muted">{link.description}</span>
                  </span>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
