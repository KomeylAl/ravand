"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/checkbox";
import { setNotificationPreferenceAction } from "@/server/actions/notifications";

type Pref = { category: string; label: string; inApp: boolean; email: boolean };

export function NotificationPreferences({ initial }: { initial: Pref[] }) {
  const router = useRouter();
  const [prefs, setPrefs] = React.useState(initial);
  const [error, setError] = React.useState<string | null>(null);
  const [pendingCat, setPendingCat] = React.useState<string | null>(null);
  const [, startTransition] = React.useTransition();

  function update(category: string, field: "inApp" | "email", value: boolean) {
    const next = prefs.map((pref) => (pref.category === category ? { ...pref, [field]: value } : pref));
    setPrefs(next);
    setPendingCat(category);
    setError(null);
    const target = next.find((pref) => pref.category === category)!;
    startTransition(async () => {
      const result = await setNotificationPreferenceAction({
        category,
        inApp: target.inApp,
        email: target.email,
      });
      setPendingCat(null);
      if (!result.ok) {
        setError(result.error);
        setPrefs(prefs);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-2">
      {error ? (
        <p className="rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-[12px] text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-[1fr_70px_70px] gap-2 border-b border-border pb-2 text-[10.5px] text-muted">
        <span>دسته اعلان</span>
        <span className="text-center">درون‌برنامه</span>
        <span className="text-center">ایمیل</span>
      </div>
      {prefs.map((pref) => (
        <div key={pref.category} className="grid grid-cols-[1fr_70px_70px] items-center gap-2 border-b border-border py-2 last:border-b-0">
          <div>
            <p className="text-[12.5px] font-medium text-foreground">{pref.label}</p>
            <p className="text-[10px] text-muted">{pendingCat === pref.category ? "در حال ذخیره…" : "تغییر بلافاصله ذخیره می‌شود."}</p>
          </div>
          <div className="flex justify-center">
            <Switch
              checked={pref.inApp}
              onCheckedChange={(value) => update(pref.category, "inApp", value)}
              aria-label={`اعلان درون‌برنامه ${pref.label}`}
            />
          </div>
          <div className="flex justify-center">
            <Switch
              checked={pref.email}
              onCheckedChange={(value) => update(pref.category, "email", value)}
              aria-label={`اعلان ایمیل ${pref.label}`}
            />
          </div>
        </div>
      ))}
      <p className="pt-1 text-[10.5px] leading-5 text-muted">
        ارسال ایمیل تنها در صورت پیکربندی سرویس ایمیل انجام می‌شود؛ در غیر این صورت اعلان‌های درون‌برنامه در صندوق ورودی نمایش داده می‌شوند.
      </p>
    </div>
  );
}
