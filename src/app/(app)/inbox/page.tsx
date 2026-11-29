import type { Metadata } from "next";
import Link from "next/link";
import { Bell, BellOff, CheckCheck } from "lucide-react";
import { requireOrgContext } from "@/server/auth/context";
import { listNotifications } from "@/server/services/notifications";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/server/actions/notifications";
import { PageHeader } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/states";
import { ActionButton } from "@/components/app/action-button";
import { formatRelative, formatDateTime } from "@/lib/jalali";
import { NOTIFICATION_TYPE_META } from "@/lib/labels";

export const instant = false;

export const metadata: Metadata = { title: "صندوق ورودی" };

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const ctx = await requireOrgContext();
  const { filter } = await searchParams;
  const unreadOnly = filter === "unread";
  const notifications = await listNotifications(ctx, { unreadOnly, limit: 80 });
  const unread = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        title="صندوق ورودی"
        description="اعلان‌های واگذاری تسک، منشن‌ها، تأییدها و ریسک پروژه‌ها"
        actions={
          <ActionButton
            action={markAllNotificationsReadAction}
            id="all"
            icon={<CheckCheck className="size-4" />}
            variant="secondary"
            title="خواندن همه"
          >
            خواندن همه
          </ActionButton>
        }
      />

      <div className="mb-4 flex items-center gap-2">
        <Link
          href="/inbox"
          className={`rounded-full border px-3 py-1.5 text-[12px] transition-colors ${!unreadOnly ? "border-primary bg-primary-soft text-primary-strong" : "border-border bg-surface text-muted hover:text-foreground"}`}
        >
          همه
        </Link>
        <Link
          href="/inbox?filter=unread"
          className={`rounded-full border px-3 py-1.5 text-[12px] transition-colors ${unreadOnly ? "border-primary bg-primary-soft text-primary-strong" : "border-border bg-surface text-muted hover:text-foreground"}`}
        >
          خوانده‌نشده ({unread.toLocaleString("fa-IR")})
        </Link>
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={unreadOnly ? <BellOff /> : <Bell />}
          title={unreadOnly ? "اعلان خوانده‌نشده‌ای نیست" : "هنوز اعلانی ندارید"}
          description="با فعالیت در پروژه‌ها، اعلان‌های مرتبط با شما اینجا جمع می‌شوند."
        />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
          {notifications.map((notification) => {
            const meta = NOTIFICATION_TYPE_META[notification.type];
            return (
              <li
                key={notification.id}
                className={`px-4 py-3.5 transition-colors ${notification.readAt ? "" : "bg-primary-soft/25"}`}
              >
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`size-2 rounded-full ${notification.readAt ? "bg-border" : "bg-primary"}`} aria-hidden />
                      <span className="text-[13px] font-medium text-foreground">{notification.title}</span>
                      <Badge tone="neutral">{meta.label}</Badge>
                    </div>
                    {notification.body ? (
                      <p className="mt-1 text-[12.5px] leading-6 text-muted">{notification.body}</p>
                    ) : null}
                    <p className="mt-1 text-[10.5px] text-muted" title={formatDateTime(notification.createdAt)}>
                      {formatRelative(notification.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {notification.href ? (
                      <Link
                        href={notification.href}
                        className="rounded-md border border-border px-2.5 py-1 text-[11.5px] text-foreground-soft transition-colors hover:border-border-strong"
                      >
                        مشاهده
                      </Link>
                    ) : null}
                    {!notification.readAt ? (
                      <ActionButton
                        action={markNotificationReadAction}
                        id={notification.id}
                        variant="ghost"
                        title="علامت‌گذاری خوانده‌شده"
                        size="sm"
                      >
                        خواندم
                      </ActionButton>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
