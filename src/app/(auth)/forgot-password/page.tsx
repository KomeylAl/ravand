import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "بازیابی رمز عبور" };

export default function ForgotPasswordPage() {
  return (
    <div>
      <h1 className="text-[26px] font-bold tracking-tight">بازیابی رمز عبور</h1>
      <p className="mt-1.5 text-[13px] leading-6 text-muted">
        ایمیل حساب خود را وارد کنید تا لینک تنظیم رمز جدید برایتان ارسال شود.
      </p>
      <div className="mt-7">
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
