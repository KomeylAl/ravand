import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { RegisterForm } from "@/components/auth-forms";
import { oauthProviderFlags } from "@/server/auth/oauth";

export const instant = false;

export const metadata: Metadata = { title: "ساخت حساب" };

export default async function RegisterPage() {
  await connection();
  return (
    <div>
      <h1 className="text-[26px] font-bold tracking-tight">ساخت حساب</h1>
      <p className="mt-1.5 text-[13px] leading-6 text-muted">
        در کمتر از یک دقیقه فضای کاری تیم خود را بسازید.
      </p>
      <div className="mt-7">
        <RegisterForm oauthProviders={oauthProviderFlags()} />
      </div>
      <p className="mt-6 text-center text-[13px] text-muted">
        قبلاً ثبت‌نام کرده‌اید؟{" "}
        <Link href="/login" className="font-medium text-primary hover:underline">
          ورود
        </Link>
      </p>
    </div>
  );
}
