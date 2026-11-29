import "server-only";
import { Prisma, type ApprovalStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { forbidden, validationError } from "@/lib/errors";
import type { z } from "zod";
import type { approvalRequestSchema, approvalRespondSchema } from "@/lib/validation";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { scopedApproval, scopedFile, scopedProject, scopedTask } from "./guards";
import { ACTIVITY, notify, recordActivity } from "./activity";

const approvalInclude = {
  project: { select: { id: true, name: true, key: true, color: true } },
  client: { select: { id: true, name: true } },
  requestedBy: { select: { id: true, name: true, avatarColor: true } },
  respondedBy: { select: { id: true, name: true, avatarColor: true } },
  milestone: { select: { id: true, name: true } },
  file: { select: { id: true, name: true, mimeType: true } },
} satisfies Prisma.ApprovalInclude;

export type ApprovalFilters = {
  status?: string;
  projectId?: string;
  clientId?: string;
  view?: "inbox" | "sent" | "all";
};

export async function listApprovals(ctx: OrgContext, filters: ApprovalFilters = {}) {
  const where: Prisma.ApprovalWhereInput = {
    organizationId: ctx.organization.id,
    ...(filters.status && filters.status !== "ALL"
      ? { status: filters.status as ApprovalStatus }
      : {}),
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
    ...(ctx.isClient
      ? { clientId: ctx.membership.clientId ?? "__none__" }
      : filters.clientId
        ? { clientId: filters.clientId }
        : {}),
    ...(filters.view === "sent" ? { requestedById: ctx.user.id } : {}),
  };

  const [items, counts] = await Promise.all([
    db.approval.findMany({
      where,
      include: approvalInclude,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 100,
    }),
    db.approval.groupBy({
      by: ["status"],
      where: {
        organizationId: ctx.organization.id,
        ...(ctx.isClient ? { clientId: ctx.membership.clientId ?? "__none__" } : {}),
      },
      _count: { _all: true },
    }),
  ]);

  return {
    items,
    counts: counts.reduce<Record<string, number>>((acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    }, {}),
    canRespond: can(ctx, "approval.respond"),
    canRequest: can(ctx, "approval.request"),
  };
}

export async function getProjectApprovals(ctx: OrgContext, projectId: string) {
  const project = await scopedProject(ctx, projectId);
  return db.approval.findMany({
    where: { projectId: project.id, organizationId: ctx.organization.id },
    include: approvalInclude,
    orderBy: { createdAt: "desc" },
  });
}

export async function requestApproval(ctx: OrgContext, input: z.infer<typeof approvalRequestSchema>) {
  if (!can(ctx, "approval.request")) throw forbidden("اجازه ثبت درخواست تأیید را ندارید.");
  const project = await scopedProject(ctx, input.projectId);

  const clientId = input.clientId ?? project.clientId;
  if (clientId) {
    const client = await db.client.findFirst({
      where: { id: clientId, organizationId: ctx.organization.id },
    });
    if (!client) throw validationError("مشتری انتخاب‌شده معتبر نیست.");
  } else {
    throw validationError("برای درخواست تأیید باید مشتری پروژه مشخص باشد.");
  }

  let milestoneId: string | null = null;
  let fileId: string | null = null;
  if (input.targetType === "MILESTONE" && input.targetId) {
    const milestone = await db.milestone.findFirst({ where: { id: input.targetId, projectId: project.id } });
    if (!milestone) throw validationError("مرحله انتخاب‌شده معتبر نیست.");
    milestoneId = milestone.id;
  }
  if (input.targetType === "FILE" && input.targetId) {
    const file = await scopedFile(ctx, input.targetId);
    if (file.projectId !== project.id) throw validationError("فایل به این پروژه تعلق ندارد.");
    fileId = file.id;
  }
  if (input.targetType === "TASK" && input.targetId) {
    const { project: taskProject } = await scopedTask(ctx, input.targetId);
    if (taskProject.id !== project.id) throw validationError("تسک به این پروژه تعلق ندارد.");
  }

  const approval = await db.$transaction(async (tx) => {
    const created = await tx.approval.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: project.id,
        targetType: input.targetType,
        targetId: input.targetId,
        milestoneId,
        fileId,
        title: input.title,
        description: input.description,
        requestedById: ctx.user.id,
        clientId,
      },
      include: approvalInclude,
    });
    await tx.activity.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: project.id,
        actorId: ctx.user.id,
        type: ACTIVITY.APPROVAL_REQUESTED,
        data: { title: created.title, project: project.name, clientId },
      },
    });
    return created;
  });

  const clientMembers = await db.membership.findMany({
    where: {
      organizationId: ctx.organization.id,
      status: "ACTIVE",
      role: "CLIENT",
      clientId,
    },
    select: { userId: true },
  });
  await notify({
    organizationId: ctx.organization.id,
    userIds: clientMembers.map((m) => m.userId),
    actorId: ctx.user.id,
    type: "APPROVAL_REQUEST",
    title: `درخواست تأیید: ${approval.title}`,
    body: `پروژه ${project.name}`,
    href: `/approvals`,
    entityType: "Approval",
    entityId: approval.id,
  });

  return approval;
}

export async function respondApproval(ctx: OrgContext, input: z.infer<typeof approvalRespondSchema>) {
  if (!can(ctx, "approval.respond")) throw forbidden("شما اجازه پاسخ به درخواست تأیید را ندارید.");
  const { approval, project } = await scopedApproval(ctx, input.approvalId);
  if (ctx.isClient && approval.clientId !== ctx.membership.clientId) {
    throw forbidden("این درخواست تأیید مربوط به سازمان شما نیست.");
  }
  if (approval.status !== "PENDING") throw validationError("به این درخواست قبلاً پاسخ داده شده است.");

  const updated = await db.approval.update({
    where: { id: approval.id },
    data: {
      status: input.decision,
      respondedAt: new Date(),
      respondedById: ctx.user.id,
      responseNote: input.note,
    },
    include: approvalInclude,
  });

  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: input.decision === "APPROVED" ? ACTIVITY.APPROVAL_APPROVED : ACTIVITY.APPROVAL_CHANGES_REQUESTED,
    projectId: project.id,
    data: { title: approval.title, decision: input.decision, note: input.note },
  });

  const recipients = [approval.requestedById];
  if (project.managerId) recipients.push(project.managerId);
  await notify({
    organizationId: ctx.organization.id,
    userIds: recipients,
    actorId: ctx.user.id,
    type: "APPROVAL_RESULT",
    title:
      input.decision === "APPROVED"
        ? `«${approval.title}» تأیید شد`
        : `«${approval.title}» نیازمند اصلاح است`,
    body: input.note ?? undefined,
    href: `/projects/${project.id}/approvals`,
    entityType: "Approval",
    entityId: approval.id,
  });

  return updated;
}

export async function cancelApproval(ctx: OrgContext, approvalId: string) {
  const { approval } = await scopedApproval(ctx, approvalId);
  if (approval.requestedById !== ctx.user.id && !can(ctx, "approval.request")) {
    throw forbidden("اجازه لغو این درخواست را ندارید.");
  }
  if (approval.status !== "PENDING") throw validationError("فقط درخواست‌های در انتظار قابل لغو هستند.");
  await db.approval.update({ where: { id: approval.id }, data: { status: "CANCELLED" } });
}

export async function getPendingApprovalsForClient(ctx: OrgContext) {
  if (!ctx.membership.clientId) return [];
  return db.approval.findMany({
    where: {
      organizationId: ctx.organization.id,
      clientId: ctx.membership.clientId,
      status: "PENDING",
    },
    include: approvalInclude,
    orderBy: { createdAt: "asc" },
  });
}
