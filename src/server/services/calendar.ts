import "server-only";
import { db } from "@/lib/db";
import { forbidden, validationError } from "@/lib/errors";
import type { z } from "zod";
import type { calendarEventSchema } from "@/lib/validation";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { scopedProject } from "./guards";

export type CalendarItem = {
  id: string;
  kind: "task" | "milestone" | "event" | "approval";
  title: string;
  date: Date;
  end?: Date | null;
  time?: string | null;
  allDay: boolean;
  projectId: string | null;
  projectName: string | null;
  projectColor: string;
  href: string;
  done?: boolean;
  overdue?: boolean;
};

const projectAccess = (ctx: OrgContext) =>
  ctx.isClient ? { clientId: ctx.membership.clientId ?? "__none__" } : {};

export async function getCalendarItems(ctx: OrgContext, from: Date, to: Date): Promise<CalendarItem[]> {
  const [tasks, milestones, events, approvals] = await Promise.all([
    db.task.findMany({
      where: {
        archivedAt: null,
        dueDate: { gte: from, lte: to },
        ...(ctx.isClient ? { clientVisible: true } : {}),
        project: {
          organizationId: ctx.organization.id,
          status: { notIn: ["ARCHIVED"] },
          ...projectAccess(ctx),
        },
      },
      select: {
        id: true,
        title: true,
        dueDate: true,
        status: { select: { category: true } },
        project: { select: { id: true, name: true, color: true } },
      },
      take: 500,
    }),
    db.milestone.findMany({
      where: {
        dueDate: { gte: from, lte: to },
        project: {
          organizationId: ctx.organization.id,
          status: { notIn: ["ARCHIVED"] },
          ...projectAccess(ctx),
        },
      },
      select: {
        id: true,
        name: true,
        dueDate: true,
        status: true,
        project: { select: { id: true, name: true, color: true } },
      },
      take: 200,
    }),
    db.calendarEvent.findMany({
      where: {
        organizationId: ctx.organization.id,
        startAt: { gte: from, lte: to },
        ...(ctx.isClient ? { project: { clientId: ctx.membership.clientId ?? "__none__" } } : {}),
      },
      include: { project: { select: { id: true, name: true, color: true } } },
      take: 200,
    }),
    can(ctx, "approval.view")
      ? db.approval.findMany({
          where: {
            organizationId: ctx.organization.id,
            status: "PENDING",
            createdAt: { gte: from, lte: to },
            ...(ctx.isClient ? { clientId: ctx.membership.clientId ?? "__none__" } : {}),
          },
          include: { project: { select: { id: true, name: true, color: true } } },
          take: 100,
        })
      : Promise.resolve([]),
  ]);

  const now = new Date();
  const items: CalendarItem[] = [];

  for (const task of tasks) {
    if (!task.dueDate) continue;
    items.push({
      id: `task-${task.id}`,
      kind: "task",
      title: task.title,
      date: task.dueDate,
      allDay: true,
      projectId: task.project.id,
      projectName: task.project.name,
      projectColor: task.project.color,
      href: `/tasks/${task.id}`,
      done: task.status.category === "DONE",
      overdue: task.status.category !== "DONE" && task.dueDate < now,
    });
  }
  for (const milestone of milestones) {
    if (!milestone.dueDate) continue;
    items.push({
      id: `milestone-${milestone.id}`,
      kind: "milestone",
      title: milestone.name,
      date: milestone.dueDate,
      allDay: true,
      projectId: milestone.project.id,
      projectName: milestone.project.name,
      projectColor: milestone.project.color,
      href: `/projects/${milestone.project.id}/milestones`,
      done: milestone.status === "COMPLETED",
      overdue: milestone.status !== "COMPLETED" && milestone.dueDate < now,
    });
  }
  for (const event of events) {
    items.push({
      id: `event-${event.id}`,
      kind: "event",
      title: event.title,
      date: event.startAt,
      end: event.endAt,
      allDay: event.allDay,
      projectId: event.project?.id ?? null,
      projectName: event.project?.name ?? null,
      projectColor: event.project?.color ?? "#0f766e",
      href: event.project ? `/projects/${event.project.id}/calendar` : `/calendar`,
    });
  }
  for (const approval of approvals) {
    items.push({
      id: `approval-${approval.id}`,
      kind: "approval",
      title: approval.title,
      date: approval.createdAt,
      allDay: true,
      projectId: approval.project.id,
      projectName: approval.project.name,
      projectColor: approval.project.color,
      href: `/approvals`,
    });
  }

  return items.sort((a, b) => a.date.getTime() - b.date.getTime());
}

export async function createCalendarEvent(ctx: OrgContext, input: z.infer<typeof calendarEventSchema>) {
  if (input.projectId) await scopedProject(ctx, input.projectId);
  if (input.endAt && input.endAt < input.startAt) {
    throw validationError("زمان پایان نمی‌تواند قبل از شروع باشد.");
  }
  return db.calendarEvent.create({
    data: {
      organizationId: ctx.organization.id,
      projectId: input.projectId,
      title: input.title,
      description: input.description,
      type: input.type,
      startAt: input.startAt,
      endAt: input.endAt,
      allDay: input.allDay,
      createdById: ctx.user.id,
    },
  });
}

export async function deleteCalendarEvent(ctx: OrgContext, eventId: string) {
  const event = await db.calendarEvent.findFirst({
    where: { id: eventId, organizationId: ctx.organization.id },
  });
  if (!event) throw validationError("رویداد یافت نشد.");
  if (event.createdById !== ctx.user.id && !can(ctx, "project.update")) {
    throw forbidden("اجازه حذف این رویداد را ندارید.");
  }
  await db.calendarEvent.delete({ where: { id: event.id } });
}
