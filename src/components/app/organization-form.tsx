"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FormError, Input, NativeSelect } from "@/components/ui/input";
import { DAY_LABELS } from "@/lib/labels";
import { updateOrganizationAction } from "@/server/actions/organizations";

const MODULES: { key: string; label: string; description: string }[] = [
  { key: "ai", label: "دستیار هوشمند", description: "گفتگو، تحلیل و برنامه‌ریزی با AI" },
  { key: "clientPortal", label: "پورتال مشتری", description: "دسترسی محدود مشتری به پروژه‌های خودش" },
  { key: "finance", label: "مالی و سودآوری", description: "بودجه، هزینه، زمان و گزارش سود" },
  { key: "timeTracking", label: "ثبت زمان", description: "تایم‌شیت روی تسک‌ها و پروژه‌ها" },
  { key: "gantt", label: "گانت و وابستگی‌ها", description: "نمای زمان‌بندی و مسیر بحرانی" },
  { key: "integrations", label: "اتصال‌های خارجی", description: "API، وبهوک و افزونه‌ها" },
];

export function OrganizationForm({
  name,
  timezone,
  currency,
  locale,
  calendarSystem,
  workingDays,
  workdayStart,
  workdayEnd,
  settings,
}: {
  name: string;
  timezone: string;
  currency: string;
  locale: string;
  calendarSystem: string;
  workingDays: number[];
  workdayStart: number;
  workdayEnd: number;
  settings: Record<string, boolean>;
}) {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [days, setDays] = React.useState<number[]>(workingDays);
  const [modules, setModules] = React.useState<Record<string, boolean>>(settings);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      name: form.get("name"),
      timezone: form.get("timezone"),
      currency: form.get("currency"),
      locale: form.get("locale"),
      calendarSystem: form.get("calendarSystem"),
      workingDays: days,
      workdayStart: Math.round(Number(form.get("startHour") ?? 9) * 60),
      workdayEnd: Math.round(Number(form.get("endHour") ?? 18) * 60),
      settings: {
        ai: Boolean(modules.ai),
        clientPortal: Boolean(modules.clientPortal),
        finance: Boolean(modules.finance),
        timeTracking: Boolean(modules.timeTracking),
        gantt: Boolean(modules.gantt),
        integrations: Boolean(modules.integrations),
      },
    };
    startTransition(async () => {
      setError(null);
      setSuccess(false);
      const result = await updateOrganizationAction(payload);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSuccess(true);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {error ? <FormError message={error} /> : null}
      {success ? (
        <p role="status" className="rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[12px] text-success">
          تنظیمات سازمان ذخیره شد.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="نام سازمان" htmlFor="org-name" required>
          <Input id="org-name" name="name" defaultValue={name} required />
        </Field>
        <Field label="منطقه زمانی" htmlFor="org-tz">
          <NativeSelect id="org-tz" name="timezone" defaultValue={timezone}>
            <option value="Asia/Tehran">Asia/Tehran</option>
            <option value="UTC">UTC</option>
            <option value="Europe/Berlin">Europe/Berlin</option>
            <option value="America/New_York">America/New_York</option>
          </NativeSelect>
        </Field>
        <Field label="واحد پول" htmlFor="org-currency">
          <NativeSelect id="org-currency" name="currency" defaultValue={currency}>
            <option value="IRT">تومان (IRT)</option>
            <option value="IRR">ریال (IRR)</option>
            <option value="USD">دلار (USD)</option>
            <option value="EUR">یورو (EUR)</option>
          </NativeSelect>
        </Field>
        <Field label="سیستم تقویم" htmlFor="org-calendar">
          <NativeSelect id="org-calendar" name="calendarSystem" defaultValue={calendarSystem}>
            <option value="jalali">شمسی (جلالی)</option>
            <option value="gregorian">میلادی</option>
          </NativeSelect>
        </Field>
        <Field label="زبان" htmlFor="org-locale">
          <NativeSelect id="org-locale" name="locale" defaultValue={locale}>
            <option value="fa-IR">فارسی</option>
            <option value="en-US">English</option>
          </NativeSelect>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="شروع روز کاری (ساعت)" htmlFor="org-start">
            <Input id="org-start" name="startHour" type="number" min={0} max={23} step={0.5} defaultValue={String(workdayStart / 60)} dir="ltr" />
          </Field>
          <Field label="پایان روز کاری (ساعت)" htmlFor="org-end">
            <Input id="org-end" name="endHour" type="number" min={0} max={24} step={0.5} defaultValue={String(workdayEnd / 60)} dir="ltr" />
          </Field>
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[12.5px] font-medium text-foreground-soft">روزهای کاری</p>
        <div className="flex flex-wrap gap-1.5">
          {DAY_LABELS.map((day, index) => {
            const checked = days.includes(index);
            return (
              <label
                key={day}
                className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11.5px] transition-colors ${
                  checked ? "border-primary/40 bg-primary-soft text-primary-strong" : "border-border bg-surface text-muted"
                }`}
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(value) =>
                    setDays((current) => (value === true ? [...current, index] : current.filter((d) => d !== index)))
                  }
                />
                {day}
              </label>
            );
          })}
        </div>
      </div>

      <div>
        <p className="mb-1.5 text-[12.5px] font-medium text-foreground-soft">ماژول‌های سازمان</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {MODULES.map((module) => (
            <label key={module.key} className="flex cursor-pointer items-start gap-2 rounded-md border border-border p-2.5">
              <Checkbox
                checked={Boolean(modules[module.key])}
                onCheckedChange={(value) => setModules((current) => ({ ...current, [module.key]: value === true }))}
                className="mt-0.5"
              />
              <span>
                <span className="block text-[12px] font-medium text-foreground">{module.label}</span>
                <span className="block text-[10.5px] text-muted">{module.description}</span>
              </span>
            </label>
          ))}
        </div>
      </div>

      <Button type="submit" loading={pending}>ذخیره تنظیمات سازمان</Button>
    </form>
  );
}
