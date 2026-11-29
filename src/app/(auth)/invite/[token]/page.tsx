import type { Metadata } from "next";
import Link from "next/link";
import { findInvitationByToken } from "@/server/services/organizations";
import { getSessionUser } from "@/server/auth/session";
import { oauthProviderFlags } from "@/server/auth/oauth";
import { OAuthButtons, RegisterForm } from "@/components/auth-forms";
import { AcceptInviteButton, InviteLoginForm } from "./invite-client";

export const metadata: Metadata = { title: "پذیرش دعوت" };
export const instant = false;

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [invite, user] = await Promise.all([findInvitationByToken(token), getSessionUser()]);

  if (!invite) {
    return (
      <div className="text-center">
        <h1 className="text-[24px] font-bold">دعوت یافت نشد</h1>
        <p className="mt-2 text-[13px] leading-6 text-muted">
          لینک دعوت نامعتبر است یا حذف شده است. از مدیر سازمان بخواهید دعوت جدیدی ارسال کند.
        </p>
        <Link href="/login" className="mt-6 inline-block text-[13px] font-medium text-primary hover:underline">
          رفتن به صفحه ورود
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 rounded-lg border border-border bg-surface-2 p-4">
        <div className="text-[11px] text-muted">دعوت به سازمان</div>
        <div className="mt-1 text-[17px] font-bold">{invite.organization.name}</div>
        <p className="mt-1 text-[12px] text-muted">
          دعوت‌کننده: {invite.invitedBy.name} · ایمیل دعوت: <span dir="ltr" className="font-mono">{invite.email}</span>
        </p>
      </div>

      {invite.expiredReason ? (
        <div className="rounded-md border border-warning/30 bg-warning-soft px-3 py-2 text-[13px] text-warning">
          {invite.expiredReason}
        </div>
      ) : user ? (
        <div className="space-y-4">
          {user.email.toLowerCase() === invite.email.toLowerCase() ? (
            <>
              <p className="text-[13px] leading-6 text-muted">
                وارد حساب <b className="text-foreground">{user.name}</b> هستید. برای پیوستن به این سازمان تأیید کنید.
              </p>
              <AcceptInviteButton token={token} loggedIn />
            </>
          ) : (
            <div className="rounded-md border border-danger/25 bg-danger-soft px-3 py-2 text-[12.5px] text-danger">
              این دعوت برای <span dir="ltr" className="font-mono">{invite.email}</span> صادر شده است، اما با حساب دیگری وارد شده‌اید.
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <h1 className="text-[20px] font-bold">وارد شوید</h1>
            <p className="mt-1 text-[12.5px] text-muted">اگر قبلاً حساب دارید با همان ایمیل وارد شوید.</p>
            <div className="mt-4"><InviteLoginForm token={token} /></div>
          </div>
          <OAuthButtons providers={oauthProviderFlags()} inviteToken={token} />
          <div className="flex items-center gap-3 text-[11px] text-muted">
            <span className="h-px flex-1 bg-border" />
            یا ساخت حساب جدید
            <span className="h-px flex-1 bg-border" />
          </div>
          <RegisterForm inviteToken={token} lockedEmail={invite.email} inviteName={invite.organization.name} />
        </div>
      )}
    </div>
  );
}
