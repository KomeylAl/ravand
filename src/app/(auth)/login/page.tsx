import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { FormError } from "@/components/ui/input";
import { oauthErrorMessage, sanitizeNextPath } from "@/lib/oauth";
import { oauthProviderFlags } from "@/server/auth/oauth";
import { getSessionUser } from "@/server/auth/session";

export const instant = false;

export const metadata: Metadata = { title: "ورود" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; oauth?: string }>;
}) {
  if (await getSessionUser()) redirect("/dashboard");
  const params = await searchParams;
  const next = sanitizeNextPath(typeof params.next === "string" ? params.next : undefined);
  const oauthError = oauthErrorMessage(typeof params.oauth === "string" ? params.oauth : undefined);
  return (
    <div>
      <h1 className="text-[26px] font-bold tracking-tight">خوش برگشتید</h1>
      <p className="mt-1.5 text-[13px] leading-6 text-muted">
        وارد فضای کاری خود شوید و از وضعیت واقعی کارها باخبر شوید.
      </p>
      <div className="mt-7">
        {oauthError ? (
          <div className="mb-4">
            <FormError message={oauthError} />
          </div>
        ) : null}
        <LoginForm oauthProviders={oauthProviderFlags()} oauthNext={next} />
      </div>
      <p className="mt-6 text-center text-[13px] text-muted">
        حساب ندارید؟{" "}
        <Link href="/register" className="font-medium text-primary hover:underline">
          ساخت حساب جدید
        </Link>
      </p>
    </div>
  );
}
