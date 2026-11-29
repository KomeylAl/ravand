"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Switch } from "@/components/ui/checkbox";
import { updateOrganizationAction } from "@/server/actions/organizations";

export function AiModuleToggle({
  enabled,
  organization,
  settings,
}: {
  enabled: boolean;
  organization: {
    name: string;
    timezone: string;
    currency: string;
    locale: string;
    calendarSystem: string;
    workingDays: number[];
    workdayStart: number;
    workdayEnd: number;
  };
  settings: Record<string, boolean>;
}) {
  const router = useRouter();
  const [checked, setChecked] = React.useState(enabled);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  function toggle(value: boolean) {
    setChecked(value);
    setError(null);
    startTransition(async () => {
      const result = await updateOrganizationAction({
        ...organization,
        settings: { ...settings, ai: value },
      });
      if (!result.ok) {
        setError(result.error);
        setChecked(!value);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div>
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-border p-3">
        <span>
          <span className="block text-[12.5px] font-medium">فعال بودن دستیار هوشمند در سازمان</span>
          <span className="block text-[10.5px] text-muted">با غیرفعال‌سازی، دسترسی به گفتگو، تحلیل و برنامه‌ریزی AI برای همه اعضا بسته می‌شود.</span>
        </span>
        <Switch checked={checked} onCheckedChange={toggle} disabled={pending} aria-label="فعال بودن هوش مصنوعی" />
      </label>
      {error ? <p className="mt-1.5 text-[11px] text-danger" role="alert">{error}</p> : null}
    </div>
  );
}
