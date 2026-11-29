import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, Plug, Plus, ShieldAlert, Trash2, Webhook } from "lucide-react";
import { can, requireOrgContext } from "@/server/auth/context";
import { listIntegrations } from "@/server/services/integrations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PermissionDenied } from "@/components/ui/states";
import { DialogForm } from "@/components/app/dialog-form";
import { ActionButton } from "@/components/app/action-button";
import { CreateApiKey } from "@/components/app/create-api-key";
import { createWebhookAction, deleteWebhookAction, revokeApiKeyAction } from "@/server/actions/integrations";
import { formatRelative, faNum } from "@/lib/jalali";

export const instant = false;

export const metadata: Metadata = { title: "اتصال‌ها و API" };

const EVENT_LABELS: Record<string, string> = {
  "task.created": "ایجاد تسک",
  "task.completed": "تکمیل تسک",
  "task.assigned": "واگذاری تسک",
  "project.health_changed": "تغییر سلامت پروژه",
  "approval.requested": "درخواست تأیید",
  "approval.responded": "پاسخ تأیید",
  "milestone.completed": "تکمیل مرحله",
};

export default async function IntegrationsSettingsPage() {
  const ctx = await requireOrgContext();
  if (!can(ctx, "org.update")) {
    return <PermissionDenied message="مدیریت اتصال‌ها و کلیدهای API فقط برای مدیران سازمان مجاز است." />;
  }
  const data = await listIntegrations(ctx);
  const enabled = data.integrationsEnabled && can(ctx, "org.update");

  return (
    <div className="space-y-4">
      {!data.integrationsEnabled ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warning/30 bg-warning-soft px-3.5 py-3 text-[12px] text-warning">
          <span className="flex items-center gap-2">
            <ShieldAlert className="size-4" />
            ماژول اتصال‌های خارجی غیرفعال است. تا فعال‌سازی، ساخت کلید و وبهوک مسدود است.
          </span>
          <Button asChild size="sm" variant="secondary">
            <Link href="/settings/organization">رفتن به تنظیمات سازمان</Link>
          </Button>
        </div>
      ) : null}

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-4 text-muted" />
              کلیدهای API
            </CardTitle>
            <p className="mt-0.5 text-[11px] text-muted">دسترسی برنامه‌ای با همان قواعد نقش‌محور. کلید خام فقط یک‌بار نمایش داده می‌شود.</p>
          </div>
          {enabled ? <CreateApiKey /> : null}
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {data.apiKeys.length === 0 ? (
            <p className="px-5 py-5 text-[12px] text-muted">کلیدی ساخته نشده است.</p>
          ) : (
            data.apiKeys.map((key) => (
              <div key={key.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5 text-[12.5px] font-medium">
                    {key.name}
                    {key.revokedAt ? <Badge tone="danger">باطل‌شده</Badge> : <Badge tone="success">فعال</Badge>}
                    {key.scopes.map((scope) => (
                      <Badge key={scope} tone="outline">{scope === "write" ? "نوشتن" : "خواندن"}</Badge>
                    ))}
                  </span>
                  <span dir="ltr" className="block text-[10.5px] text-muted">{key.prefix}••••••••</span>
                  <span className="text-[10px] text-muted">
                    ساخته‌شده توسط {key.createdBy.name} · {formatRelative(key.createdAt)}
                    {key.lastUsedAt ? ` · آخرین استفاده ${formatRelative(key.lastUsedAt)}` : " · هرگز استفاده نشده"}
                  </span>
                </span>
                {!key.revokedAt && enabled ? (
                  <ActionButton
                    action={revokeApiKeyAction}
                    id={key.id}
                    variant="ghost"
                    confirm={{ title: "ابطال کلید", description: "دسترسی این کلید فوراً قطع می‌شود.", confirmLabel: "ابطال", tone: "danger" }}
                  >
                    ابطال
                  </ActionButton>
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="size-4 text-muted" />
              وبهوک‌ها
            </CardTitle>
            <p className="mt-0.5 text-[11px] text-muted">رویدادهای انتخاب‌شده با امضای HMAC به آدرس شما ارسال می‌شوند.</p>
          </div>
          {enabled ? (
            <DialogForm
              triggerLabel="وبهوک جدید"
              triggerIcon={<Plus className="size-3.5" />}
              title="ثبت وبهوک"
              submitLabel="ثبت وبهوک"
              fields={[
                { name: "url", label: "آدرس دریافت", type: "text", required: true, full: true, placeholder: "https://example.com/hooks/ravand" },
                {
                  name: "events",
                  label: "رویدادها",
                  type: "checkboxes",
                  options: data.events.map((event) => ({ value: event, label: EVENT_LABELS[event] ?? event })),
                  full: true,
                },
              ]}
              action={createWebhookAction}
              wide
            />
          ) : null}
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {data.webhooks.length === 0 ? (
            <p className="px-5 py-5 text-[12px] text-muted">وبهوکی ثبت نشده است.</p>
          ) : (
            data.webhooks.map((webhook) => (
              <div key={webhook.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="min-w-0 flex-1">
                  <span dir="ltr" className="block truncate text-[12px] font-medium">{webhook.url}</span>
                  <span className="flex flex-wrap items-center gap-1.5 pt-1">
                    {webhook.events.map((event) => (
                      <Badge key={event} tone="outline">{EVENT_LABELS[event] ?? event}</Badge>
                    ))}
                  </span>
                  <span className="text-[10px] text-muted">
                    {faNum(webhook._count.deliveries)} ارسال · {formatRelative(webhook.createdAt)}
                  </span>
                </span>
                <Badge tone={webhook.isActive ? "success" : "neutral"}>{webhook.isActive ? "فعال" : "غیرفعال"}</Badge>
                {enabled ? (
                  <ActionButton
                    action={deleteWebhookAction}
                    id={webhook.id}
                    variant="ghost"
                    size="icon-sm"
                    iconOnly
                    icon={<Trash2 className="size-3.5" />}
                    title="حذف وبهوک"
                    confirm={{ title: "حذف وبهوک", confirmLabel: "حذف", tone: "danger" }}
                  />
                ) : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plug className="size-4 text-muted" />
            ارسال‌های اخیر
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {data.deliveries.length === 0 ? (
            <div className="p-5">
              <EmptyState compact title="ارسالی ثبت نشده" description="پس از وقوع رویدادهای انتخاب‌شده، گزارش ارسال اینجا نمایش داده می‌شود." />
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {data.deliveries.map((delivery) => (
                <li key={delivery.id} className="flex flex-wrap items-center gap-2 px-5 py-2.5 text-[11px]">
                  <Badge tone={delivery.deliveredAt ? "success" : delivery.error ? "danger" : "warning"}>
                    {delivery.deliveredAt ? "تحویل‌شده" : delivery.error ? "خطا" : "در انتظار"}
                  </Badge>
                  <span className="truncate text-muted" dir="ltr">{delivery.endpoint.url}</span>
                  <span className="text-[10px] text-muted">{delivery.eventType}</span>
                  <span className="ms-auto text-[10px] text-muted">
                    {delivery.statusCode ? `کد ${delivery.statusCode} · ` : ""}تلاش {faNum(delivery.attempts)} · {formatRelative(delivery.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <p className="text-[10.5px] leading-5 text-muted">
        همه کلیدها و وبهوک‌ها به همین سازمان محدودند؛ درخواست‌های API با کلید سازمان دیگر هرگز به داده این سازمان دسترسی ندارند.
      </p>
    </div>
  );
}
