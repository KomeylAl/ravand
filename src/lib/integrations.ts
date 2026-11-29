export const WEBHOOK_EVENTS = [
  "task.created",
  "task.completed",
  "task.assigned",
  "project.health_changed",
  "approval.requested",
  "approval.responded",
  "milestone.completed",
] as const;

export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export const WEBHOOK_EVENT_LABELS: Record<WebhookEvent, string> = {
  "task.created": "ایجاد وظیفه",
  "task.completed": "تکمیل وظیفه",
  "task.assigned": "واگذاری وظیفه",
  "project.health_changed": "تغییر سلامت پروژه",
  "approval.requested": "درخواست تأیید",
  "approval.responded": "پاسخ به تأیید",
  "milestone.completed": "تکمیل مرحله",
};

/** Blocks obvious SSRF targets; hostnames are resolved by the platform at send time. */
export function isPrivateWebhookHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  if (host === "::1" || host === "0:0:0:0:0:0:0:1") return true;
  if (/^(fc|fd|fe80|ff)[0-9a-f:]*$/i.test(host)) return true;
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}
