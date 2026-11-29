import "server-only";
import { db } from "@/lib/db";
import type { OrgContext } from "@/server/auth/context";

export const NOTIFICATION_CATEGORIES = [
  { key: "task", label: "تسک‌ها و واگذاری‌ها" },
  { key: "comment", label: "دیدگاه‌ها و منشن‌ها" },
  { key: "approval", label: "درخواست‌های تأیید" },
  { key: "project", label: "ریسک و سلامت پروژه" },
  { key: "system", label: "سیستمی و دعوت‌ها" },
] as const;

export async function listNotifications(ctx: OrgContext, options: { unreadOnly?: boolean; limit?: number } = {}) {
  return db.notification.findMany({
    where: {
      userId: ctx.user.id,
      OR: [{ organizationId: ctx.organization.id }, { organizationId: null }],
      ...(options.unreadOnly ? { readAt: null } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: options.limit ?? 50,
  });
}

export async function unreadNotificationCount(ctx: OrgContext) {
  return db.notification.count({
    where: {
      userId: ctx.user.id,
      readAt: null,
      OR: [{ organizationId: ctx.organization.id }, { organizationId: null }],
    },
  });
}

export async function markNotificationRead(ctx: OrgContext, notificationId: string) {
  return db.notification.updateMany({
    where: { id: notificationId, userId: ctx.user.id },
    data: { readAt: new Date() },
  });
}

export async function markAllNotificationsRead(ctx: OrgContext) {
  return db.notification.updateMany({
    where: {
      userId: ctx.user.id,
      readAt: null,
      OR: [{ organizationId: ctx.organization.id }, { organizationId: null }],
    },
    data: { readAt: new Date() },
  });
}

export async function getNotificationPreferences(ctx: OrgContext) {
  const rows = await db.notificationPreference.findMany({ where: { userId: ctx.user.id } });
  return NOTIFICATION_CATEGORIES.map((category) => {
    const existing = rows.find((r) => r.category === category.key);
    return {
      category: category.key,
      label: category.label,
      inApp: existing?.inApp ?? true,
      email: existing?.email ?? true,
    };
  });
}

export async function setNotificationPreference(
  ctx: OrgContext,
  input: { category: string; inApp: boolean; email: boolean },
) {
  return db.notificationPreference.upsert({
    where: { userId_category: { userId: ctx.user.id, category: input.category } },
    update: { inApp: input.inApp, email: input.email },
    create: {
      userId: ctx.user.id,
      category: input.category,
      inApp: input.inApp,
      email: input.email,
    },
  });
}
