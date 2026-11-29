"use client";

import * as React from "react";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, NativeSelect } from "@/components/ui/input";
import { changePasswordAction, updateProfileAction, type ProfileState } from "@/server/actions/profile";

const initial: ProfileState = {};

export function ProfileForm({
  name,
  jobTitle,
  phone,
  timezone,
}: {
  name: string;
  jobTitle: string | null;
  phone: string | null;
  timezone: string;
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, initial);
  return (
    <form action={formAction} className="space-y-3">
      {state.error ? <FormError message={state.error} /> : null}
      {state.success ? (
        <p className="rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[12px] text-success" role="status">
          {state.success}
        </p>
      ) : null}
      <Field label="نام کامل" htmlFor="profile-name" error={state.fieldErrors?.name}>
        <Input id="profile-name" name="name" defaultValue={name} required aria-invalid={Boolean(state.fieldErrors?.name)} />
      </Field>
      <Field label="سِمت" htmlFor="profile-job" error={state.fieldErrors?.jobTitle}>
        <Input id="profile-job" name="jobTitle" defaultValue={jobTitle ?? ""} placeholder="مثلاً مدیر محصول" />
      </Field>
      <Field label="تلفن" htmlFor="profile-phone" error={state.fieldErrors?.phone}>
        <Input id="profile-phone" name="phone" defaultValue={phone ?? ""} dir="ltr" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="منطقه زمانی" htmlFor="profile-tz">
          <NativeSelect id="profile-tz" name="timezone" defaultValue={timezone}>
            <option value="Asia/Tehran">Asia/Tehran</option>
            <option value="UTC">UTC</option>
            <option value="Europe/Berlin">Europe/Berlin</option>
            <option value="America/New_York">America/New_York</option>
          </NativeSelect>
        </Field>
        <Field label="زبان" htmlFor="profile-locale">
          <NativeSelect id="profile-locale" name="locale" defaultValue="fa-IR">
            <option value="fa-IR">فارسی</option>
            <option value="en-US">English</option>
          </NativeSelect>
        </Field>
      </div>
      <Button type="submit" loading={pending}>ذخیره پروفایل</Button>
    </form>
  );
}

export function PasswordForm({ hasPassword = true }: { hasPassword?: boolean }) {
  const [state, formAction, pending] = useActionState(changePasswordAction, initial);
  return (
    <form action={formAction} className="space-y-3">
      {state.error ? <FormError message={state.error} /> : null}
      {state.success ? (
        <p className="rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[12px] text-success" role="status">
          {state.success}
        </p>
      ) : null}
      {hasPassword ? (
        <Field label="رمز عبور فعلی" htmlFor="pw-current" error={state.fieldErrors?.currentPassword}>
          <Input id="pw-current" name="currentPassword" type="password" autoComplete="current-password" required />
        </Field>
      ) : (
        <p className="rounded-md border border-border bg-surface-2 px-3 py-2 text-[11.5px] leading-5 text-muted">
          این حساب با گوگل یا گیت‌هاب ساخته شده و هنوز رمز عبوری ندارد. برای ورود با ایمیل، یک رمز تعیین کنید.
        </p>
      )}
      <Field label="رمز عبور جدید" htmlFor="pw-new" hint="حداقل ۸ کاراکتر" error={state.fieldErrors?.newPassword}>
        <Input id="pw-new" name="newPassword" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="تکرار رمز جدید" htmlFor="pw-confirm" error={state.fieldErrors?.confirmPassword}>
        <Input id="pw-confirm" name="confirmPassword" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" variant="secondary" loading={pending}>
        {hasPassword ? "تغییر رمز عبور" : "تعیین رمز عبور"}
      </Button>
    </form>
  );
}
