"use client";

import * as React from "react";
import { useActionState } from "react";
import { ArrowLeft, Building2, Check, Globe2 } from "lucide-react";
import type { OnboardingState } from "@/server/actions/organizations";
import { createOrganizationAction } from "@/server/actions/organizations";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { DAY_LABELS_SHORT } from "@/lib/labels";

const initialState: OnboardingState = {};
const WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function OnboardingForm({ userName }: { userName: string }) {
  const [state, formAction, pending] = useActionState(createOrganizationAction, initialState);
  const [workingDays, setWorkingDays] = React.useState<number[]>([0, 1, 2, 3, 4, 5]);

  const toggleDay = (day: number) =>
    setWorkingDays((current) =>
      current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort(),
    );

  return (
    <form action={formAction} className="space-y-5">
      {state.error ? <FormError message={state.error} /> : null}
      <div className="rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-[12.5px] leading-6 text-primary-strong">
        {userName} عزیز، خوش آمدید. با ساخت سازمان، فضای کاری شما با تقویم جلالی و تنظیمات فارسی آماده می‌شود.
      </div>

      <Field label="نام سازمان" htmlFor="name" error={state.fieldErrors?.name} required>
        <div className="relative">
          <Building2 className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <Input
            id="name"
            name="name"
            placeholder="مثلاً استودیو روند"
            className="h-10 pe-9"
            autoFocus
            required
          />
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="واحد پول" htmlFor="currency">
          <NativeSelect id="currency" name="currency" defaultValue="IRT" className="h-10">
            <option value="IRT">تومان (IRT)</option>
            <option value="IRR">ریال (IRR)</option>
            <option value="USD">دلار (USD)</option>
            <option value="EUR">یورو (EUR)</option>
          </NativeSelect>
        </Field>
        <Field label="منطقه زمانی" htmlFor="timezone">
          <NativeSelect id="timezone" name="timezone" defaultValue="Asia/Tehran" className="h-10">
            <option value="Asia/Tehran">تهران (Asia/Tehran)</option>
            <option value="Asia/Dubai">دوبی (Asia/Dubai)</option>
            <option value="Europe/London">لندن (Europe/London)</option>
            <option value="Europe/Berlin">برلین (Europe/Berlin)</option>
            <option value="America/New_York">نیویورک (America/New_York)</option>
          </NativeSelect>
        </Field>
      </div>

      <Field label="روزهای کاری هفته" hint="محاسبه ظرفیت و تقویم بر همین اساس انجام می‌شود.">
        <div className="flex flex-wrap gap-1.5">
          {WEEK_DAYS.map((day) => {
            const active = workingDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                onClick={() => toggleDay(day)}
                className={cn(
                  "grid size-9 place-items-center rounded-md border text-[12px] transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface text-muted hover:border-border-strong",
                )}
              >
                {DAY_LABELS_SHORT[day]}
              </button>
            );
          })}
          {workingDays.map((day) => (
            <input key={`hidden-${day}`} type="hidden" name="workingDays" value={day} />
          ))}
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="شروع کار" htmlFor="workdayStart">
          <NativeSelect id="workdayStart" name="workdayStart" defaultValue="540" className="h-10">
            {Array.from({ length: 31 }, (_, i) => 360 + i * 30).map((minutes) => (
              <option key={minutes} value={minutes}>
                {String(Math.floor(minutes / 60)).padStart(2, "0")}:{String(minutes % 60).padStart(2, "0")}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="پایان کار" htmlFor="workdayEnd">
          <NativeSelect id="workdayEnd" name="workdayEnd" defaultValue="1080" className="h-10">
            {Array.from({ length: 31 }, (_, i) => 720 + i * 30).map((minutes) => (
              <option key={minutes} value={minutes}>
                {String(Math.floor(minutes / 60)).padStart(2, "0")}:{String(minutes % 60).padStart(2, "0")}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <Button type="submit" size="lg" className="w-full" loading={pending}>
        ساخت سازمان
        <ArrowLeft className="size-4" />
      </Button>
      <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted">
        <Globe2 className="size-3.5" />
        تقویم پیش‌فرض: جلالی · زبان: فارسی (fa-IR)
      </p>
    </form>
  );
}

export function OnboardingSteps() {
  const steps = ["ساخت سازمان", "دعوت تیم", "اولین پروژه"];
  return (
    <ol className="mb-8 flex items-center gap-2 text-[11px]">
      {steps.map((step, index) => (
        <li key={step} className="flex items-center gap-2">
          <span
            className={cn(
              "grid size-5 place-items-center rounded-full border text-[10px]",
              index === 0
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border text-muted",
            )}
          >
            {index === 0 ? <Check className="size-3" /> : index + 1}
          </span>
          <span className={index === 0 ? "font-medium text-foreground" : "text-muted"}>{step}</span>
          {index < steps.length - 1 ? <span className="mx-1 h-px w-6 bg-border" /> : null}
        </li>
      ))}
    </ol>
  );
}
