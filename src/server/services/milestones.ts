import "server-only";
import type { MilestoneStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { forbidden, validationError } from "@/lib/errors";
import type { z } from "zod";
import type { milestoneSchema } from "@/lib/validation";
import type { OrgContext } from "@/server/auth/context";
import { assertMemberOfOrg, can } from "@/server/auth/context";
import { scopedMilestone, scopedProject } from "./guards";
import { ACTIVITY, notify, recordActivity } from "./activity";

export async function listProjectMilestones(ctx: OrgContext, projectId: string) {
  const project = await scopedProject(ctx, projectId);
  const milestones = await db.milestone.findMany({
    where: { projectId: project.id },
    orderBy: [{ sortOrder: "asc" }, { dueDate: "asc" }],
    include: {
      owner: { select: { id: true, name: true, avatarColor: true } },
      tasks: {
        select: { id: true, status: { select: { category: true } }, clientVisible: true },
      },
      _count: { select: { approvals: true, files: true } },
    },
  });
  const now = new Date();
  return milestones.map((milestone) => {
    const tasks = ctx.isClient ? milestone.tasks.filter((t) => t.clientVisible) : milestone.tasks;
    const done = tasks.filter((t) => t.status.category === "DONE").length;
    return {
      ...milestone,
      taskCount: tasks.length,
      doneCount: done,
      progress: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
      isOverdue: Boolean(milestone.dueDate && milestone.dueDate < now && milestone.status !== "COMPLETED"),
    };
  });
}

export async function createMilestone(ctx: OrgContext, input: z.infer<typeof milestoneSchema>) {
  const project = await scopedProject(ctx, input.projectId);
  if (!can(ctx, "project.update")) throw forbidden("اجازه ساخت مرحله را ندارید.");
  if (input.ownerId) {
    const membership = await assertMemberOfOrg(ctx.organization.id, input.ownerId);
    if (!membership) throw validationError("مالک مرحله باید عضو سازمان باشد.");
  }
  const last = await db.milestone.findFirst({
    where: { projectId: project.id },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  const milestone = await db.milestone.create({
    data: {
      projectId: project.id,
      name: input.name,
      description: input.description,
      dueDate: input.dueDate,
      status: input.status,
      ownerId: input.ownerId,
      sortOrder: (last?.sortOrder ?? 0) + 1,
    },
  });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.MILESTONE_CREATED,
    projectId: project.id,
    data: { name: milestone.name, project: project.name },
  });
  return milestone;
}

export async function updateMilestone(ctx: OrgContext, input: z.infer<typeof milestoneSchema> & { id: string }) {
  const existing = await scopedMilestone(ctx, input.id);
  if (!can(ctx, "project.update")) throw forbidden("اجازه ویرایش مرحله را ندارید.");
  if (input.ownerId) {
    const membership = await assertMemberOfOrg(ctx.organization.id, input.ownerId);
    if (!membership) throw validationError("مالک مرحله باید عضو سازمان باشد.");
  }
  const status = input.status as MilestoneStatus;
  const milestone = await db.milestone.update({
    where: { id: existing.id },
    data: {
      name: input.name,
      description: input.description,
      dueDate: input.dueDate,
      status,
      ownerId: input.ownerId,
      completedAt: status === "COMPLETED" ? existing.completedAt ?? new Date() : null,
    },
  });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: status === "COMPLETED" && existing.status !== "COMPLETED" ? ACTIVITY.MILESTONE_COMPLETED : ACTIVITY.MILESTONE_UPDATED,
    projectId: existing.projectId,
    data: { name: milestone.name, from: existing.status, to: status },
  });
  if (status === "COMPLETED" && existing.status !== "COMPLETED") {
    const project = await db.project.findUnique({ where: { id: existing.projectId }, select: { name: true, managerId: true } });
    if (project?.managerId && project.managerId !== ctx.user.id) {
      await notify({
        organizationId: ctx.organization.id,
        userIds: [project.managerId],
        actorId: ctx.user.id,
        type: "SYSTEM",
        title: `مرحله «${milestone.name}» تکمیل شد`,
        body: `پروژه ${project.name}`,
        href: `/projects/${existing.projectId}/milestones`,
      });
    }
  }
  return milestone;
}

export async function setMilestoneStatus(ctx: OrgContext, milestoneId: string, status: MilestoneStatus) {
  const existing = await scopedMilestone(ctx, milestoneId);
  if (!can(ctx, "project.update")) throw forbidden("اجازه تغییر وضعیت را ندارید.");
  const updated = await db.milestone.update({
    where: { id: existing.id },
    data: {
      status,
      completedAt: status === "COMPLETED" ? new Date() : null,
    },
  });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: status === "COMPLETED" ? ACTIVITY.MILESTONE_COMPLETED : ACTIVITY.MILESTONE_UPDATED,
    projectId: existing.projectId,
    data: { name: existing.name, to: status },
  });
  return updated;
}

export async function deleteMilestone(ctx: OrgContext, milestoneId: string) {
  const existing = await scopedMilestone(ctx, milestoneId);
  if (!can(ctx, "project.update")) throw forbidden("اجازه حذف مرحله را ندارید.");
  await db.milestone.delete({ where: { id: existing.id } });
}

export async function getUpcomingMilestones(ctx: OrgContext, days = 30) {
  const now = new Date();
  const until = new Date(now.getTime() + days * 86_400_000);
  return db.milestone.findMany({
    where: {
      status: { not: "COMPLETED" },
      dueDate: { gte: now, lte: until },
      project: {
        organizationId: ctx.organization.id,
        status: { notIn: ["ARCHIVED", "COMPLETED"] },
        ...(ctx.isClient ? { clientId: ctx.membership.clientId ?? "__none__" } : {}),
      },
    },
    orderBy: { dueDate: "asc" },
    take: 12,
    include: { project: { select: { id: true, name: true, key: true, color: true } } },
  });
}
