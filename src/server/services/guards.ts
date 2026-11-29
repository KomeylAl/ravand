import "server-only";
import type { Project, Task } from "@prisma/client";
import { db } from "@/lib/db";
import { forbidden, notFound } from "@/lib/errors";
import type { OrgContext } from "@/server/auth/context";

const PRIVILEGED_ROLES = new Set(["OWNER", "ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]);

/**
 * Loads a project strictly inside the caller's organization and applies
 * project-level visibility rules. Every project-scoped service must start here.
 */
export async function scopedProject(ctx: OrgContext, projectId: string): Promise<Project> {
  const project = await db.project.findFirst({
    where: { id: projectId, organizationId: ctx.organization.id },
  });
  if (!project) throw notFound("پروژه مورد نظر یافت نشد.");

  if (ctx.isClient) {
    if (!ctx.membership.clientId || project.clientId !== ctx.membership.clientId) {
      throw forbidden("شما به این پروژه دسترسی ندارید.");
    }
    return project;
  }

  if (!PRIVILEGED_ROLES.has(ctx.role) && project.visibility === "RESTRICTED") {
    const member = await db.projectMember.findUnique({
      where: { projectId_userId: { projectId: project.id, userId: ctx.user.id } },
    });
    if (!member) throw forbidden("این پروژه برای شما خصوصی است.");
  }
  return project;
}

export async function scopedTask(
  ctx: OrgContext,
  taskId: string,
): Promise<{ task: Task; project: Project }> {
  const task = await db.task.findUnique({ where: { id: taskId }, include: { project: true } });
  if (!task || task.project.organizationId !== ctx.organization.id) {
    throw notFound("تسک مورد نظر یافت نشد.");
  }
  if (ctx.isClient && !task.clientVisible) throw notFound("تسک مورد نظر یافت نشد.");
  await scopedProject(ctx, task.projectId);
  return { task, project: task.project };
}

export async function scopedTeam(ctx: OrgContext, teamId: string) {
  const team = await db.team.findFirst({
    where: { id: teamId, organizationId: ctx.organization.id },
  });
  if (!team) throw notFound("تیم مورد نظر یافت نشد.");
  return team;
}

export async function scopedClient(ctx: OrgContext, clientId: string) {
  const client = await db.client.findFirst({
    where: { id: clientId, organizationId: ctx.organization.id },
  });
  if (!client) throw notFound("مشتری مورد نظر یافت نشد.");
  return client;
}

export async function scopedMilestone(ctx: OrgContext, milestoneId: string) {
  const milestone = await db.milestone.findUnique({
    where: { id: milestoneId },
    include: { project: true },
  });
  if (!milestone || milestone.project.organizationId !== ctx.organization.id) {
    throw notFound("مرحله مورد نظر یافت نشد.");
  }
  await scopedProject(ctx, milestone.projectId);
  return milestone;
}

export async function scopedApproval(ctx: OrgContext, approvalId: string) {
  const approval = await db.approval.findFirst({
    where: { id: approvalId, organizationId: ctx.organization.id },
  });
  if (!approval) throw notFound("درخواست تأیید یافت نشد.");
  const project = await scopedProject(ctx, approval.projectId);
  if (ctx.isClient && approval.clientId !== ctx.membership.clientId) {
    throw forbidden("این درخواست تأیید مربوط به شما نیست.");
  }
  return { approval, project };
}

export async function scopedFile(ctx: OrgContext, fileId: string) {
  const file = await db.file.findFirst({
    where: { id: fileId, organizationId: ctx.organization.id, deletedAt: null },
  });
  if (!file) throw notFound("فایل مورد نظر یافت نشد.");
  if (ctx.isClient && !file.clientVisible) throw forbidden("دسترسی به این فایل مجاز نیست.");
  if (file.projectId) await scopedProject(ctx, file.projectId);
  return file;
}

/** Users that belong to the organization and can be assigned work. */
export async function assignableMembers(ctx: OrgContext) {
  return db.membership.findMany({
    where: {
      organizationId: ctx.organization.id,
      status: "ACTIVE",
      role: { notIn: ["CLIENT", "GUEST"] },
    },
    include: {
      user: { select: { id: true, name: true, email: true, avatarColor: true, jobTitle: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
}

export async function orgMemberUserIds(ctx: OrgContext): Promise<string[]> {
  const rows = await db.membership.findMany({
    where: { organizationId: ctx.organization.id, status: "ACTIVE" },
    select: { userId: true },
  });
  return rows.map((r) => r.userId);
}
