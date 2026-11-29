"use client";

import * as React from "react";
import Link from "next/link";
import { useActionState } from "react";
import { Eye, EyeOff, Mail, User, LockKeyhole, ArrowLeft } from "lucide-react";
import type { OAuthProviderFlags } from "@/lib/oauth";
import type { AuthState } from "@/server/actions/auth";
import { forgotPasswordAction, loginAction, registerAction, resetPasswordAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const initialState: AuthState = {};

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.28H12v4.32h6.44a5.51 5.51 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.17 3.57-8.66Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3.01c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.95H1.26v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.26a12 12 0 0 0 0 10.76l4.01-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.62l4.01 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}

function GitHubMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 fill-current">
      <path d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2.2c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.12 3.05.74.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.18c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
    </svg>
  );
}

export function OAuthButtons({
  providers,
  next,
  inviteToken,
}: {
  providers: OAuthProviderFlags;
  next?: string;
  inviteToken?: string;
}) {
  if (!providers.google && !providers.github) return null;

  const params = new URLSearchParams();
  if (next) params.set("next", next);
  if (inviteToken) params.set("invite", inviteToken);
  const query = params.toString();
  const suffix = query ? `?${query}` : "";

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-[11px] text-muted">
        <span className="h-px flex-1 bg-border" />
        <span>یا</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {providers.google ? (
          <a
            href={`/api/auth/oauth/google${suffix}`}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3 text-[12.5px] font-medium text-foreground transition-colors hover:bg-surface-2"
          >
            <GoogleMark />
            ادامه با گوگل
          </a>
        ) : null}
        {providers.github ? (
          <a
            href={`/api/auth/oauth/github${suffix}`}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3 text-[12.5px] font-medium text-foreground transition-colors hover:bg-surface-2"
          >
            <GitHubMark />
            ادامه با گیت‌هاب
          </a>
        ) : null}
      </div>
    </div>
  );
}

export function PasswordField({
  name = "password",
  label = "رمز عبور",
  autoComplete = "current-password",
  error,
  defaultValue,
  hint,
}: {
  name?: string;
  label?: string;
  autoComplete?: string;
  error?: string;
  defaultValue?: string;
  hint?: string;
}) {
  const [visible, setVisible] = React.useState(false);
  return (
    <Field label={label} htmlFor={name} error={error} hint={hint}>
      <div className="relative">
        <LockKeyhole className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <Input
          id={name}
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
          aria-invalid={Boolean(error)}
          required
          className="h-10 pe-9 ps-10"
          minLength={8}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute start-1.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-foreground"
          aria-label={visible ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
          tabIndex={-1}
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </Field>
  );
}

export function LoginForm({
  oauthProviders = { google: false, github: false },
  oauthNext,
}: {
  oauthProviders?: OAuthProviderFlags;
  oauthNext?: string;
}) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4" noValidate>
        {state.error ? <FormError message={state.error} /> : null}
        <Field label="ایمیل" htmlFor="email" error={state.fieldErrors?.email}>
          <div className="relative">
            <Mail className="pointer-events-none absolute inset-e-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              id="email"
              name="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              placeholder="you@company.com"
              className="h-10 ps-9 text-start"
              aria-invalid={Boolean(state.fieldErrors?.email)}
              required
            />
          </div>
        </Field>
        <PasswordField error={state.fieldErrors?.password} />
        <div className="flex items-center justify-between text-[12px]">
          <Link href="/forgot-password" className="text-primary hover:underline">
            رمز عبور را فراموش کرده‌اید؟
          </Link>
          <span className="text-muted">ورود امن با نشست رمزنگاری‌شده</span>
        </div>
        <Button type="submit" className="h-10 w-full" loading={pending}>
          ورود به روند
        </Button>
      </form>
      <OAuthButtons providers={oauthProviders} next={oauthNext} />
    </div>
  );
}

export function RegisterForm({
  inviteToken,
  lockedEmail,
  inviteName,
  oauthProviders = { google: false, github: false },
}: {
  inviteToken?: string;
  lockedEmail?: string;
  inviteName?: string;
  oauthProviders?: OAuthProviderFlags;
}) {
  const [state, formAction, pending] = useActionState(registerAction, initialState);
  return (
    <div className="space-y-5">
      <form action={formAction} className="space-y-4" noValidate>
        {inviteToken ? <input type="hidden" name="inviteToken" value={inviteToken} /> : null}
        {inviteName ? (
          <div className="rounded-md border border-primary/20 bg-primary-soft px-3 py-2 text-[12.5px] text-primary-strong">
            برای پیوستن به «{inviteName}» حساب خود را بسازید.
          </div>
        ) : null}
        {state.error ? <FormError message={state.error} /> : null}
        <Field label="نام و نام خانوادگی" htmlFor="name" error={state.fieldErrors?.name}>
          <div className="relative">
            <User className="pointer-events-none absolute inset-e-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              id="name"
              name="name"
              autoComplete="name"
              placeholder="مثلاً سارا احمدی"
              className="h-10 pe-9"
              aria-invalid={Boolean(state.fieldErrors?.name)}
              required
            />
          </div>
        </Field>
        <Field label="ایمیل" htmlFor="email" error={state.fieldErrors?.email}>
          <div className="relative">
            <Mail className="pointer-events-none absolute inset-e-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <Input
              id="email"
              name="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              placeholder="you@company.com"
              defaultValue={lockedEmail}
              readOnly={Boolean(lockedEmail)}
              className="h-10 ps-9 text-start read-only:bg-surface-2"
              aria-invalid={Boolean(state.fieldErrors?.email)}
              required
            />
          </div>
        </Field>
        <PasswordField
          autoComplete="new-password"
          error={state.fieldErrors?.password}
          hint="حداقل ۸ کاراکتر؛ ترکیبی از حرف و عدد امن‌تر است."
        />
        <Button type="submit" className="h-10 w-full" loading={pending}>
          ساخت حساب و شروع
        </Button>
        <p className="text-center text-[11.5px] leading-5 text-muted">
          با ساخت حساب، شرایط استفاده و سیاست حریم خصوصی روند را می‌پذیرید.
        </p>
      </form>
      <OAuthButtons providers={oauthProviders} inviteToken={inviteToken} />
    </div>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, initialState);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error ? <FormError message={state.error} /> : null}
      {state.success ? (
        <div className="space-y-2">
          <div className="rounded-md border border-success/25 bg-success-soft px-3 py-2 text-[12.5px] text-success">
            {state.success}
          </div>
          {state.devLink ? (
            <div className="rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-[12px] leading-5 text-warning">
              در محیط توسعه، ایمیل ارسال نمی‌شود. لینک بازیابی:
              <Link href={state.devLink} className="mt-1 block break-all underline">
                {state.devLink}
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}
      <Field label="ایمیل حساب" htmlFor="email" error={state.fieldErrors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          placeholder="you@company.com"
          className="h-10 text-start"
          required
        />
      </Field>
      <Button type="submit" className="h-10 w-full" loading={pending}>
        ارسال لینک بازیابی
      </Button>
      <Link href="/login" className="flex items-center justify-center gap-1.5 text-[12.5px] text-muted hover:text-foreground">
        <ArrowLeft className="size-3.5" />
        بازگشت به ورود
      </Link>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPasswordAction, initialState);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      {state.error ? <FormError message={state.error} /> : null}
      <PasswordField
        autoComplete="new-password"
        error={state.fieldErrors?.password}
        hint="حداقل ۸ کاراکتر"
      />
      <Field label="تکرار رمز عبور" htmlFor="confirmPassword" error={state.fieldErrors?.confirmPassword}>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          className={cn("h-10")}
          required
        />
      </Field>
      <Button type="submit" className="h-10 w-full" loading={pending}>
        ذخیره رمز جدید
      </Button>
    </form>
  );
}
