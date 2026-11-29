import type { Metadata } from "next";
import Link from "next/link";
import { requireOrgContext } from "@/server/auth/context";
import { SettingsNav } from "@/components/app/settings-nav";

export const metadata: Metadata = { title: "تنظیمات" };

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const ctx = await requireOrgContext();
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-5">
        <h1 className="text-[22px] font-bold tracking-tight">تنظیمات</h1>
        <p className="mt-1 text-[13px] text-muted">مدیریت سازمان، اعضا، اعلان‌ها و امنیت · {ctx.organization.name}</p>
      </div>
      <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <SettingsNav
          items={[
            { href: "/settings", label: "نمای کلی" },
            { href: "/settings/profile", label: "پروفایل من" },
            { href: "/settings/organization", label: "سازمان" },
            { href: "/settings/members", label: "اعضا و دعوت‌ها" },
            { href: "/settings/notifications", label: "اعلان‌ها" },
            { href: "/settings/integrations", label: "اتصال‌ها و API" },
            { href: "/settings/ai", label: "هوش مصنوعی" },
            { href: "/settings/audit", label: "رویدادها و امنیت" },
          ]}
        />
        <div className="min-w-0">{children}</div>
      </div>
      <p className="mt-8 text-center text-[10.5px] text-muted">
        <Link href="/dashboard" className="hover:text-foreground">بازگشت به داشبورد</Link>
      </p>
    </div>
  );
}
