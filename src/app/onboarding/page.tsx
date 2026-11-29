import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RavandMark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import { PageSkeleton } from "@/components/ui/states";
import { getMemberships } from "@/server/auth/context";
import { requireUser } from "@/server/auth/context";
import { OnboardingForm, OnboardingSteps } from "./onboarding-form";

export const instant = false;

export const metadata = { title: "ساخت سازمان" };

async function OnboardingContent() {
  const user = await requireUser();
  const memberships = await getMemberships();
  if (memberships.length > 0) redirect("/dashboard");

  return (
    <>
      <OnboardingSteps />
      <OnboardingForm userName={user.name} />
      <p className="mt-6 text-center text-[12px] text-muted">
        از قبل سازمان دارید؟{" "}
        <Link href="/dashboard" className="font-medium text-primary hover:underline">
          ورود به داشبورد
        </Link>
      </p>
    </>
  );
}

export default function OnboardingPage() {
  return (
    <div className="relative flex min-h-svh flex-col bg-canvas">
      <div className="pointer-events-none absolute inset-0 bg-dots opacity-60" aria-hidden />
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <div className="flex items-center gap-2.5">
          <RavandMark className="size-8" />
          <div className="leading-tight">
            <p className="text-[15px] font-bold text-foreground">روند</p>
            <p className="text-[11px] text-muted">هوش پروژه‌ها</p>
          </div>
        </div>
        <ThemeToggle />
      </header>
      <main className="relative z-10 flex flex-1 items-start justify-center px-5 pb-16 pt-6 sm:pt-12">
        <div className="w-full max-w-lg">
          <div className="mb-6 space-y-1.5 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">فضای کاری خود را بسازید</h1>
            <p className="text-[13px] leading-6 text-muted">
              اطلاعات سازمان را وارد کنید؛ پروژه‌ها، تیم و مشتریان را بعداً هم می‌توانید تنظیم کنید.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-7">
            <Suspense fallback={<PageSkeleton />}>
              <OnboardingContent />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}
