import "server-only";
import type { NotificationType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { queueActivityWebhook } from "./webhooks";

export const ACTIVITY = {
  PROJECT_CREATED: "PROJECT_CREATED",
  PROJECT_UPDATED: "PROJECT_UPDATED",
  PROJECT_ARCHIVED: "PROJECT_ARCHIVED",
  PROJECT_HEALTH_CHANGED: "PROJECT_HEALTH_CHANGED",
  TASK_CREATED: "TASK_CREATED",
  TASK_UPDATED: "TASK_UPDATED",
  TASK_ASSIGNED: "TASK_ASSIGNED",
  TASK_COMPLETED: "TASK_COMPLETED",
  TASK_REOPENED: "TASK_REOPENED",
  TASK_STATUS_CHANGED: "TASK_STATUS_CHANGED",
  TASK_DELETED: "TASK_DELETED",
  TASK_DEPENDENCY_ADDED: "TASK_DEPENDENCY_ADDED",
  COMMENT_ADDED: "COMMENT_ADDED",
  FILE_UPLOADED: "FILE_UPLOADED",
  MEMBER_INVITED: "MEMBER_INVITED",
  MEMBER_JOINED: "MEMBER_JOINED",
  MEMBER_ROLE_CHANGED: "MEMBER_ROLE_CHANGED",
  MEMBER_REMOVED: "MEMBER_REMOVED",
  MILESTONE_CREATED: "MILESTONE_CREATED",
  MILESTONE_UPDATED: "MILESTONE_UPDATED",
  MILESTONE_COMPLETED: "MILESTONE_COMPLETED",
  APPROVAL_REQUESTED: "APPROVAL_REQUESTED",
  APPROVAL_APPROVED: "APPROVAL_APPROVED",
  APPROVAL_CHANGES_REQUESTED: "APPROVAL_CHANGES_REQUESTED",
  TIME_LOGGED: "TIME_LOGGED",
  EXPENSE_CREATED: "EXPENSE_CREATED",
  EXPENSE_APPROVED: "EXPENSE_APPROVED",
  TEAM_CREATED: "TEAM_CREATED",
  CLIENT_CREATED: "CLIENT_CREATED",
  AI_INSIGHT_GENERATED: "AI_INSIGHT_GENERATED",
} as const;

export type ActivityType = (typeof ACTIVITY)[keyof typeof ACTIVITY];

type ActivityInput = {
  organizationId: string;
  actorId: string | null;
  type: ActivityType;
  projectId?: string | null;
  taskId?: string | null;
  data?: Prisma.InputJsonValue;
};

export async function recordActivity(input: ActivityInput) {
  try {
    const activity = await db.activity.create({
      data: {
        organizationId: input.organizationId,
        actorId: input.actorId,
        type: input.type,
        projectId: input.projectId ?? null,
        taskId: input.taskId ?? null,
        data: input.data ?? {},
      },
    });
    queueActivityWebhook({
      organizationId: input.organizationId,
      type: input.type,
      projectId: input.projectId,
      data: input.data,
    });
    return activity;
  } catch (error) {
    logger.error("activity.record.failed", { type: input.type, error });
    return null;
  }
}

/**
 * Stores structured activity events (never pre-rendered strings) so any locale
 * can render them. Display strings are produced by `describeActivity`.
 */
export const ACTIVITY_CATEGORY: Record<string, string> = {
  TASK_ASSIGNED: "task",
  TASK_DUE: "task",
  TASK_OVERDUE: "task",
  COMMENT_REPLY: "comment",
  MENTION: "comment",
  APPROVAL_REQUEST: "approval",
  APPROVAL_RESULT: "approval",
  PROJECT_RISK: "project",
  INVITATION: "system",
  SYSTEM: "system",
  MESSAGE: "comment",
};

type NotifyInput = {
  organizationId: string;
  userIds: string[];
  actorId?: string | null;
  type: NotificationType;
  title: string;
  body?: string;
  href?: string;
  entityType?: string;
  entityId?: string;
};

export async function notify(input: NotifyInput) {
  const recipients = Array.from(new Set(input.userIds.filter((id) => id && id !== input.actorId)));
  if (recipients.length === 0) return;
  const category = ACTIVITY_CATEGORY[input.type] ?? "system";
  const prefs = await db.notificationPreference.findMany({
    where: { userId: { in: recipients }, category },
  });
  const disabled = new Set(prefs.filter((p) => !p.inApp).map((p) => p.userId));
  const rows = recipients
    .filter((id) => !disabled.has(id))
    .map((userId) => ({
      organizationId: input.organizationId,
      userId,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      href: input.href ?? null,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
    }));
  if (rows.length === 0) return;
  await db.notification.createMany({ data: rows });
}

export async function audit(input: {
  organizationId?: string | null;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ip?: string;
  userAgent?: string;
}) {
  try {
    await db.auditLog.create({
      data: {
        organizationId: input.organizationId ?? null,
        actorId: input.actorId,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: input.metadata ?? {},
        ip: input.ip,
        userAgent: input.userAgent,
      },
    });
  } catch (error) {
    logger.error("audit.write.failed", { action: input.action, error });
  }
}
