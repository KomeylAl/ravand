import type { Metadata } from "next";
import { requireOrgContext } from "@/server/auth/context";
import { getNotificationPreferences } from "@/server/services/notifications";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NotificationPreferences } from "@/components/app/notification-preferences";

export const instant = false;

export const metadata: Metadata = { title: "تنظیمات اعلان‌ها" };

export default async function NotificationsSettingsPage() {
  const ctx = await requireOrgContext();
  const prefs = await getNotificationPreferences(ctx);
  return (
    <Card>
      <CardHeader>
        <CardTitle>کانال‌های اعلان</CardTitle>
        <p className="text-[11.5px] text-muted">برای هر دسته مشخص کنید اعلان درون‌برنامه و ایمیل دریافت کنید یا نه. تنظیمات فقط روی حساب شما اثر دارد.</p>
      </CardHeader>
      <CardContent>
        <NotificationPreferences initial={prefs} />
      </CardContent>
    </Card>
  );
}
