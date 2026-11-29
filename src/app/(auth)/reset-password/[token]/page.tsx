import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "تنظیم رمز جدید" };
export const instant = false;

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div>
      <h1 className="text-[26px] font-bold tracking-tight">تنظیم رمز جدید</h1>
      <p className="mt-1.5 text-[13px] leading-6 text-muted">
        یک رمز قوی انتخاب کنید. پس از ذخیره، از همه دستگاه‌ها خارج می‌شوید.
      </p>
      <div className="mt-7">
        <ResetPasswordForm token={token} />
      </div>
    </div>
  );
}
