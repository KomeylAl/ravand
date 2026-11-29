import "server-only";
import { db } from "@/lib/db";
import { forbidden, notFound, validationError } from "@/lib/errors";
import type { z } from "zod";
import type { commentSchema, reactionSchema } from "@/lib/validation";
import type { OrgContext } from "@/server/auth/context";
import { assertMemberOfOrg, can } from "@/server/auth/context";
import { scopedProject, scopedTask } from "./guards";
import { ACTIVITY, notify, recordActivity } from "./activity";

export type CommentInput = z.infer<typeof commentSchema> & { mentions?: string[] };

async function resolveCommentTarget(ctx: OrgContext, entity: "task" | "project", entityId: string) {
  if (entity === "task") {
    const { task, project } = await scopedTask(ctx, entityId);
    return { project, task, href: `/tasks/${task.id}`, title: task.title };
  }
  const project = await scopedProject(ctx, entityId);
  return { project, task: null, href: `/projects/${project.id}`, title: project.name };
}

export async function addComment(ctx: OrgContext, input: CommentInput) {
  if (!can(ctx, "comment.create")) throw forbidden("اجازه ثبت دیدگاه را ندارید.");
  const target = await resolveCommentTarget(ctx, input.entity, input.entityId);

  if (input.parentId) {
    const parent = await db.comment.findFirst({
      where: {
        id: input.parentId,
        organizationId: ctx.organization.id,
        ...(input.entity === "task" ? { taskId: target.task?.id } : { projectId: target.project.id }),
      },
    });
    if (!parent) throw validationError("دیدگاهی که به آن پاسخ می‌دهید یافت نشد.");
    if (parent.parentId) throw validationError("پاسخ به پاسخ مجاز نیست.");
  }

  const mentions: string[] = [];
  for (const userId of Array.from(new Set(input.mentions ?? []))) {
    const membership = await assertMemberOfOrg(ctx.organization.id, userId);
    if (membership) mentions.push(userId);
  }
  const mentionNames = mentions.length
    ? (
        await db.user.findMany({ where: { id: { in: mentions } }, select: { id: true, name: true } })
      ).map((u) => u.name)
    : [];

  const comment = await db.$transaction(async (tx) => {
    const created = await tx.comment.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: target.project.id,
        taskId: target.task?.id ?? null,
        authorId: ctx.user.id,
        parentId: input.parentId,
        body: input.body,
        mentions,
      },
      include: { author: { select: { id: true, name: true, avatarColor: true } }, reactions: true },
    });
    await tx.activity.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: target.project.id,
        taskId: target.task?.id ?? null,
        actorId: ctx.user.id,
        type: ACTIVITY.COMMENT_ADDED,
        data: {
          title: target.title,
          excerpt: input.body.slice(0, 140),
          isReply: Boolean(input.parentId),
        },
      },
    });
    return created;
  });

  if (mentions.length > 0) {
    await notify({
      organizationId: ctx.organization.id,
      userIds: mentions,
      actorId: ctx.user.id,
      type: "MENTION",
      title: `${ctx.user.name} شما را در «${target.title}» منشن کرد`,
      body: input.body.slice(0, 180),
      href: target.href,
      entityType: input.entity,
      entityId: input.entityId,
    });
  }

  if (input.parentId) {
    const parent = await db.comment.findUnique({ where: { id: input.parentId }, select: { authorId: true } });
    if (parent && parent.authorId !== ctx.user.id && !mentions.includes(parent.authorId)) {
      await notify({
        organizationId: ctx.organization.id,
        userIds: [parent.authorId],
        actorId: ctx.user.id,
        type: "COMMENT_REPLY",
        title: `${ctx.user.name} به دیدگاه شما در «${target.title}» پاسخ داد`,
        body: input.body.slice(0, 180),
        href: target.href,
        entityType: input.entity,
        entityId: input.entityId,
      });
    }
  }

  return { comment, mentionNames };
}

export async function deleteComment(ctx: OrgContext, commentId: string) {
  const comment = await db.comment.findFirst({
    where: { id: commentId, organizationId: ctx.organization.id },
  });
  if (!comment) throw notFound("دیدگاه یافت نشد.");
  if (comment.taskId) await scopedTask(ctx, comment.taskId);
  else if (comment.projectId) await scopedProject(ctx, comment.projectId);

  const isAuthor = comment.authorId === ctx.user.id;
  if (!isAuthor && !can(ctx, "comment.moderate")) {
    throw forbidden("فقط نویسنده یا مدیر می‌تواند دیدگاه را حذف کند.");
  }
  await db.comment.update({
    where: { id: comment.id },
    data: { deletedAt: new Date(), body: "" },
  });
}

export async function toggleReaction(ctx: OrgContext, input: z.infer<typeof reactionSchema>) {
  const comment = await db.comment.findFirst({
    where: { id: input.commentId, organizationId: ctx.organization.id, deletedAt: null },
  });
  if (!comment) throw notFound("دیدگاه یافت نشد.");
  if (comment.taskId) await scopedTask(ctx, comment.taskId);
  else if (comment.projectId) await scopedProject(ctx, comment.projectId);

  const existing = await db.commentReaction.findUnique({
    where: { commentId_userId_emoji: { commentId: comment.id, userId: ctx.user.id, emoji: input.emoji } },
  });
  if (existing) {
    await db.commentReaction.delete({ where: { id: existing.id } });
    return { active: false };
  }
  await db.commentReaction.create({
    data: { commentId: comment.id, userId: ctx.user.id, emoji: input.emoji },
  });
  return { active: true };
}

export async function listProjectComments(ctx: OrgContext, projectId: string) {
  const project = await scopedProject(ctx, projectId);
  return db.comment.findMany({
    where: { projectId: project.id, parentId: null, deletedAt: null, taskId: null },
    orderBy: { createdAt: "desc" },
    include: {
      author: { select: { id: true, name: true, avatarColor: true } },
      reactions: { select: { emoji: true, userId: true } },
      replies: {
        where: { deletedAt: null },
        include: { author: { select: { id: true, name: true, avatarColor: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
}

/** Converts a comment into a real task, keeping the discussion linked via activity. */
export async function convertCommentToTask(ctx: OrgContext, commentId: string) {
  const comment = await db.comment.findFirst({
    where: { id: commentId, organizationId: ctx.organization.id, deletedAt: null },
    include: { task: true, project: true },
  });
  if (!comment || !comment.projectId) throw notFound("دیدگاه یافت نشد.");
  if (!can(ctx, "task.create")) throw forbidden("اجازه ساخت تسک را ندارید.");
  await scopedProject(ctx, comment.projectId);

  const status = await db.taskStatus.findFirst({
    where: { projectId: comment.projectId },
    orderBy: { sortOrder: "asc" },
  });
  if (!status) throw validationError("پروژه وضعیت تسک ندارد.");

  const title = comment.body.replace(/@\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\s+/g, " ").trim().slice(0, 120);
  const task = await db.task.create({
    data: {
      projectId: comment.projectId,
      title: title || "تسک جدید از دیدگاه",
      description: comment.body,
      statusId: status.id,
      creatorId: ctx.user.id,
      assigneeId: comment.authorId,
      dueDate: comment.task?.dueDate ?? null,
    },
  });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.TASK_CREATED,
    projectId: comment.projectId,
    taskId: task.id,
    data: { title: task.title, fromComment: true },
  });
  return task;
}
