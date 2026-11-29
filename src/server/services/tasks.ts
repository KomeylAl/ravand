import "server-only";
import { Prisma, type Priority, type TaskStatusCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { conflict, forbidden, validationError } from "@/lib/errors";
import type { z } from "zod";
import type { dependencySchema, moveTaskSchema, taskSchema, updateTaskSchema } from "@/lib/validation";
import type { OrgContext } from "@/server/auth/context";
import { assertMemberOfOrg, can } from "@/server/auth/context";
import { scopedProject, scopedTask } from "./guards";
import { ACTIVITY, notify, recordActivity } from "./activity";

export type CreateTaskInput = z.infer<typeof taskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

export const taskListInclude = {
  status: true,
  assignee: { select: { id: true, name: true, avatarColor: true } },
  labels: { include: { label: true } },
  _count: { select: { comments: true, subtasks: true, files: true } },
} satisfies Prisma.TaskInclude;

const startOfToday = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
};

export type ProjectTaskFilters = {
  search?: string;
  statusId?: string;
  assigneeId?: string;
  priority?: string;
  labelId?: string;
  milestoneId?: string;
  due?: "overdue" | "today" | "week" | "none";
  sort?: "manual" | "due" | "priority" | "created" | "updated";
};

function taskOrderBy(sort: ProjectTaskFilters["sort"]): Prisma.TaskOrderByWithRelationInput[] {
  switch (sort) {
    case "due":
      return [{ dueDate: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }];
    case "priority":
      return [{ priority: "desc" }, { createdAt: "desc" }];
    case "created":
      return [{ createdAt: "desc" }];
    case "updated":
      return [{ updatedAt: "desc" }];
    default:
      return [{ sortOrder: "asc" }, { createdAt: "asc" }];
  }
}

async function taskVisibilityWhere(ctx: OrgContext, projectId: string): Promise<Prisma.TaskWhereInput> {
  const base: Prisma.TaskWhereInput = { projectId, archivedAt: null };
  if (ctx.isClient) return { ...base, clientVisible: true };
  return base;
}

export async function getProjectBoard(ctx: OrgContext, projectId: string) {
  const project = await scopedProject(ctx, projectId);
  const [statuses, tasks, members, milestones, labels] = await Promise.all([
    db.taskStatus.findMany({ where: { projectId: project.id }, orderBy: { sortOrder: "asc" } }),
    db.task.findMany({
      where: await taskVisibilityWhere(ctx, project.id),
      include: taskListInclude,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    db.membership.findMany({
      where: { organizationId: ctx.organization.id, status: "ACTIVE", role: { notIn: ["CLIENT", "GUEST"] } },
      include: { user: { select: { id: true, name: true, avatarColor: true } } },
    }),
    db.milestone.findMany({
      where: { projectId: project.id },
      select: { id: true, name: true, status: true },
      orderBy: { sortOrder: "asc" },
    }),
    db.label.findMany({
      where: { organizationId: ctx.organization.id, OR: [{ projectId: null }, { projectId: project.id }] },
      orderBy: { name: "asc" },
    }),
  ]);

  const now = new Date();
  const columns = statuses.map((status) => ({
    status,
    tasks: tasks
      .filter((task) => task.statusId === status.id)
      .map((task) => ({
        ...task,
        isOverdue: Boolean(task.dueDate && task.dueDate < now && task.status.category !== "DONE"),
      })),
  }));

  return {
    project,
    columns,
    members: members.map((m) => m.user),
    milestones,
    labels,
    canEdit: can(ctx, "task.update") || can(ctx, "task.create"),
    canDrag: can(ctx, "task.reorder") || can(ctx, "task.update"),
    isClient: ctx.isClient,
    counts: {
      total: tasks.length,
      done: tasks.filter((t) => t.status.category === "DONE").length,
      overdue: tasks.filter((t) => t.dueDate && t.dueDate < now && t.status.category !== "DONE").length,
    },
  };
}

export async function listProjectTasks(ctx: OrgContext, projectId: string, filters: ProjectTaskFilters = {}) {
  const project = await scopedProject(ctx, projectId);
  const today = startOfToday();
  const weekEnd = new Date(today.getTime() + 7 * 86_400_000);
  const where: Prisma.TaskWhereInput = {
    ...(await taskVisibilityWhere(ctx, project.id)),
    ...(filters.search
      ? { title: { contains: filters.search, mode: "insensitive" } }
      : {}),
    ...(filters.statusId ? { statusId: filters.statusId } : {}),
    ...(filters.assigneeId ? { assigneeId: filters.assigneeId === "unassigned" ? null : filters.assigneeId } : {}),
    ...(filters.priority ? { priority: filters.priority as Priority } : {}),
    ...(filters.labelId ? { labels: { some: { labelId: filters.labelId } } } : {}),
    ...(filters.milestoneId ? { milestoneId: filters.milestoneId } : {}),
    ...(filters.due === "overdue"
      ? { dueDate: { lt: today }, status: { category: { not: "DONE" } } }
      : filters.due === "today"
        ? { dueDate: { gte: today, lt: new Date(today.getTime() + 86_400_000) } }
        : filters.due === "week"
          ? { dueDate: { gte: today, lt: weekEnd } }
          : filters.due === "none"
            ? { dueDate: null }
            : {}),
  };

  const tasks = await db.task.findMany({
    where,
    include: {
      ...taskListInclude,
      project: { select: { id: true, name: true, key: true, color: true } },
      milestone: { select: { id: true, name: true } },
    },
    orderBy: taskOrderBy(filters.sort),
    take: 200,
  });

  return { project, tasks };
}

/* ------------------------------------------------------------------ */
/* Create / update                                                     */
/* ------------------------------------------------------------------ */

async function assertTaskRelations(
  ctx: OrgContext,
  projectId: string,
  input: {
    statusId?: string | null;
    assigneeId?: string | null;
    teamId?: string | null;
    milestoneId?: string | null;
    parentTaskId?: string | null;
    labelIds?: string[];
    watcherIds?: string[];
  },
) {
  if (input.statusId) {
    const status = await db.taskStatus.findFirst({ where: { id: input.statusId, projectId } });
    if (!status) throw validationError("وضعیت انتخاب‌شده متعلق به این پروژه نیست.", { statusId: ["وضعیت نامعتبر است."] });
  }
  if (input.assigneeId) {
    const membership = await assertMemberOfOrg(ctx.organization.id, input.assigneeId);
    if (!membership) throw validationError("مسئول تسک باید عضو این سازمان باشد.", { assigneeId: ["عضو نامعتبر است."] });
  }
  if (input.teamId) {
    const team = await db.team.findFirst({ where: { id: input.teamId, organizationId: ctx.organization.id } });
    if (!team) throw validationError("تیم انتخاب‌شده در این سازمان نیست.", { teamId: ["تیم نامعتبر است."] });
  }
  if (input.milestoneId) {
    const milestone = await db.milestone.findFirst({ where: { id: input.milestoneId, projectId } });
    if (!milestone) throw validationError("مرحله انتخاب‌شده متعلق به این پروژه نیست.", { milestoneId: ["مرحله نامعتبر است."] });
  }
  if (input.parentTaskId) {
    const parent = await db.task.findFirst({ where: { id: input.parentTaskId, projectId } });
    if (!parent) throw validationError("تسک والد معتبر نیست.", { parentTaskId: ["تسک والد نامعتبر است."] });
  }
  for (const labelId of input.labelIds ?? []) {
    const label = await db.label.findFirst({
      where: { id: labelId, organizationId: ctx.organization.id, OR: [{ projectId: null }, { projectId }] },
    });
    if (!label) throw validationError("برچسب انتخاب‌شده معتبر نیست.", { labelIds: ["برچسب نامعتبر است."] });
  }
  for (const userId of input.watcherIds ?? []) {
    const membership = await assertMemberOfOrg(ctx.organization.id, userId);
    if (!membership) throw validationError("ناظر انتخاب‌شده عضو این سازمان نیست.", { watcherIds: ["ناظر نامعتبر است."] });
  }
}

export async function createTask(ctx: OrgContext, input: CreateTaskInput) {
  const project = await scopedProject(ctx, input.projectId);
  if (!can(ctx, "task.create")) throw forbidden("اجازه ساخت تسک را ندارید.");
  if (ctx.isClient) throw forbidden("مشتریان نمی‌توانند تسک بسازند.");
  await assertTaskRelations(ctx, project.id, input);

  const status =
    (input.statusId ? await db.taskStatus.findFirst({ where: { id: input.statusId, projectId: project.id } }) : null) ??
    (await db.taskStatus.findFirst({
      where: { projectId: project.id },
      orderBy: { sortOrder: "asc" },
    }));
  if (!status) throw validationError("این پروژه هنوز وضعیتی ندارد.", { statusId: ["وضعیت یافت نشد."] });

  const last = await db.task.findFirst({
    where: { projectId: project.id, statusId: status.id },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  const task = await db.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        projectId: project.id,
        title: input.title,
        description: input.description,
        statusId: status.id,
        parentTaskId: input.parentTaskId,
        priority: input.priority,
        assigneeId: input.assigneeId,
        creatorId: ctx.user.id,
        teamId: input.teamId,
        milestoneId: input.milestoneId,
        startDate: input.startDate,
        dueDate: input.dueDate,
        estimateMinutes: input.estimateMinutes,
        progress: status.category === "DONE" ? 100 : input.progress,
        sortOrder: (last?.sortOrder ?? 0) + 1024,
        clientVisible: ctx.isClient ? false : input.clientVisible,
        completedAt: status.category === "DONE" ? new Date() : null,
        labels: { create: input.labelIds.map((labelId) => ({ labelId })) },
        watchers: {
          create: Array.from(new Set([...(input.watcherIds ?? []), ...(input.assigneeId ? [input.assigneeId] : [])])).map(
            (userId) => ({ userId }),
          ),
        },
      },
      include: { ...taskListInclude, project: { select: { id: true, name: true, key: true, color: true } } },
    });
    await tx.activity.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: project.id,
        taskId: created.id,
        actorId: ctx.user.id,
        type: ACTIVITY.TASK_CREATED,
        data: { title: created.title, project: project.name, status: status.name },
      },
    });
    return created;
  });

  if (task.assigneeId && task.assigneeId !== ctx.user.id) {
    await notify({
      organizationId: ctx.organization.id,
      userIds: [task.assigneeId],
      actorId: ctx.user.id,
      type: "TASK_ASSIGNED",
      title: `تسک «${task.title}» به شما واگذار شد`,
      body: `پروژه ${project.name}`,
      href: `/tasks/${task.id}`,
      entityType: "Task",
      entityId: task.id,
    });
    await recordActivity({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      type: ACTIVITY.TASK_ASSIGNED,
      projectId: project.id,
      taskId: task.id,
      data: { title: task.title, assigneeId: task.assigneeId },
    });
  }

  return task;
}

export async function updateTask(ctx: OrgContext, input: UpdateTaskInput) {
  const { task, project } = await scopedTask(ctx, input.id);
  if (!can(ctx, "task.update")) throw forbidden("اجازه ویرایش تسک را ندارید.");
  await assertTaskRelations(ctx, project.id, input);

  const previousAssignee = task.assigneeId;
  const data: Prisma.TaskUncheckedUpdateInput = {
    title: input.title,
    description: input.description,
    statusId: input.statusId ?? undefined,
    parentTaskId: input.parentTaskId,
    priority: input.priority,
    assigneeId: input.assigneeId,
    teamId: input.teamId,
    milestoneId: input.milestoneId,
    startDate: input.startDate,
    dueDate: input.dueDate,
    estimateMinutes: input.estimateMinutes,
    progress: input.progress,
    clientVisible: input.clientVisible,
  };

  if (input.statusId) {
    const status = await db.taskStatus.findFirst({ where: { id: input.statusId, projectId: project.id } });
    if (status?.category === "DONE") {
      data.completedAt = task.completedAt ?? new Date();
      data.progress = 100;
    } else {
      data.completedAt = null;
    }
  }

  const updated = await db.$transaction(async (tx) => {
    if (input.labelIds) {
      await tx.taskLabel.deleteMany({ where: { taskId: task.id } });
      if (input.labelIds.length > 0) {
        await tx.taskLabel.createMany({
          data: input.labelIds.map((labelId) => ({ taskId: task.id, labelId })),
          skipDuplicates: true,
        });
      }
    }
    if (input.watcherIds) {
      await tx.taskWatcher.deleteMany({ where: { taskId: task.id } });
      if (input.watcherIds.length > 0) {
        await tx.taskWatcher.createMany({
          data: input.watcherIds.map((userId) => ({ taskId: task.id, userId })),
          skipDuplicates: true,
        });
      }
    }
    const row = await tx.task.update({
      where: { id: task.id },
      data,
      include: { ...taskListInclude, project: { select: { id: true, name: true, key: true, color: true } } },
    });
    await tx.activity.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: project.id,
        taskId: task.id,
        actorId: ctx.user.id,
        type: ACTIVITY.TASK_UPDATED,
        data: { title: row.title, project: project.name },
      },
    });
    return row;
  });

  if (updated.assigneeId && updated.assigneeId !== previousAssignee && updated.assigneeId !== ctx.user.id) {
    await notify({
      organizationId: ctx.organization.id,
      userIds: [updated.assigneeId],
      actorId: ctx.user.id,
      type: "TASK_ASSIGNED",
      title: `تسک «${updated.title}» به شما واگذار شد`,
      href: `/tasks/${updated.id}`,
      entityType: "Task",
      entityId: updated.id,
    });
  }

  return updated;
}

export async function moveTask(ctx: OrgContext, input: z.infer<typeof moveTaskSchema>) {
  const { task, project } = await scopedTask(ctx, input.taskId);
  if (!can(ctx, "task.update") && !can(ctx, "task.reorder")) throw forbidden("اجازه جابه‌جایی تسک را ندارید.");

  const targetStatus = await db.taskStatus.findFirst({
    where: { id: input.statusId, projectId: project.id },
  });
  if (!targetStatus) throw validationError("وضعیت مقصد معتبر نیست.", { statusId: ["وضعیت نامعتبر است."] });

  const siblings = await db.task.findMany({
    where: { projectId: project.id, statusId: targetStatus.id, archivedAt: null, id: { not: task.id } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, sortOrder: true },
  });

  let index = siblings.length;
  if (input.beforeTaskId) {
    const found = siblings.findIndex((s) => s.id === input.beforeTaskId);
    if (found === -1) throw validationError("تسک مرجع در مقصد یافت نشد.");
    index = found;
  }
  const prev = siblings[index - 1];
  const next = siblings[index];
  const sortOrder = prev && next ? (prev.sortOrder + next.sortOrder) / 2 : prev ? prev.sortOrder + 1024 : next ? next.sortOrder - 1024 : 1024;

  const isDone = targetStatus.category === "DONE";
  const wasDone = task.completedAt !== null;

  const updated = await db.task.update({
    where: { id: task.id },
    data: {
      statusId: targetStatus.id,
      sortOrder,
      completedAt: isDone ? task.completedAt ?? new Date() : null,
      progress: isDone ? 100 : task.progress,
    },
    include: taskListInclude,
  });

  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: isDone && !wasDone ? ACTIVITY.TASK_COMPLETED : !isDone && wasDone ? ACTIVITY.TASK_REOPENED : ACTIVITY.TASK_STATUS_CHANGED,
    projectId: project.id,
    taskId: task.id,
    data: { title: task.title, to: targetStatus.name, category: targetStatus.category },
  });

  if (isDone && !wasDone && task.assigneeId && task.assigneeId !== ctx.user.id) {
    await notify({
      organizationId: ctx.organization.id,
      userIds: [task.assigneeId],
      actorId: ctx.user.id,
      type: "SYSTEM",
      title: `تسک «${task.title}» تکمیل شد`,
      href: `/tasks/${task.id}`,
      entityType: "Task",
      entityId: task.id,
    });
  }

  return updated;
}

/** Toggles a task between the project's done status and its first non-done status. */
export async function toggleTaskComplete(ctx: OrgContext, taskId: string) {
  const { task, project } = await scopedTask(ctx, taskId);
  if (!can(ctx, "task.update")) throw forbidden("اجازه تغییر وضعیت تسک را ندارید.");

  const statuses = await db.taskStatus.findMany({
    where: { projectId: project.id },
    orderBy: { sortOrder: "asc" },
  });
  const doneStatus = statuses.find((s) => s.category === "DONE");
  const openStatus = statuses.find((s) => s.category !== "DONE");
  const current = statuses.find((s) => s.id === task.statusId);
  const target = current?.category === "DONE" ? openStatus : doneStatus;
  if (!target) throw conflict("وضعیت لازم برای این عملیات در پروژه تعریف نشده است.");

  const last = await db.task.findFirst({
    where: { projectId: project.id, statusId: target.id },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });

  const updated = await db.task.update({
    where: { id: task.id },
    data: {
      statusId: target.id,
      completedAt: target.category === "DONE" ? new Date() : null,
      progress: target.category === "DONE" ? 100 : target.category === "TODO" ? 0 : task.progress,
      sortOrder: (last?.sortOrder ?? 0) + 1024,
    },
  });

  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: target.category === "DONE" ? ACTIVITY.TASK_COMPLETED : ACTIVITY.TASK_REOPENED,
    projectId: project.id,
    taskId: task.id,
    data: { title: task.title },
  });

  return updated;
}

export async function deleteTask(ctx: OrgContext, taskId: string) {
  const { task, project } = await scopedTask(ctx, taskId);
  if (!can(ctx, "task.delete")) throw forbidden("اجازه حذف تسک را ندارید.");
  await db.task.delete({ where: { id: task.id } });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.TASK_DELETED,
    projectId: project.id,
    data: { title: task.title },
  });

  return { projectId: project.id };
}

/* ------------------------------------------------------------------ */
/* Dependencies                                                        */
/* ------------------------------------------------------------------ */

export async function addTaskDependency(ctx: OrgContext, input: z.infer<typeof dependencySchema>) {
  if (input.fromTaskId === input.toTaskId) {
    throw validationError("یک تسک نمی‌تواند به خودش وابسته باشد.");
  }
  const from = await scopedTask(ctx, input.fromTaskId);
  const to = await scopedTask(ctx, input.toTaskId);
  if (from.project.id !== to.project.id) {
    throw validationError("وابستگی فقط بین تسک‌های یک پروژه ممکن است.");
  }
  if (!can(ctx, "task.update")) throw forbidden("اجازه تعریف وابستگی را ندارید.");

  // Cycle guard: walk forward from `to` and reject if it reaches `from`.
  const edges = await db.taskDependency.findMany({
    where: { fromTask: { projectId: from.project.id } },
    select: { fromTaskId: true, toTaskId: true },
  });
  const byFrom = new Map<string, string[]>();
  for (const edge of edges) {
    const list = byFrom.get(edge.fromTaskId) ?? [];
    list.push(edge.toTaskId);
    byFrom.set(edge.fromTaskId, list);
  }
  const stack = [input.toTaskId];
  const seen = new Set<string>();
  while (stack.length > 0) {
    const current = stack.pop() as string;
    if (current === input.fromTaskId) throw conflict("این وابستگی یک حلقه ایجاد می‌کند.");
    if (seen.has(current)) continue;
    seen.add(current);
    stack.push(...(byFrom.get(current) ?? []));
  }

  try {
    const dependency = await db.taskDependency.create({
      data: { fromTaskId: input.fromTaskId, toTaskId: input.toTaskId, type: input.type },
    });
    await recordActivity({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      type: ACTIVITY.TASK_DEPENDENCY_ADDED,
      projectId: from.project.id,
      taskId: input.toTaskId,
      data: { from: from.task.title, to: to.task.title, type: input.type },
    });
    return dependency;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("این وابستگی قبلاً ثبت شده است.");
    }
    throw error;
  }
}

export async function removeTaskDependency(ctx: OrgContext, dependencyId: string) {
  const dependency = await db.taskDependency.findUnique({
    where: { id: dependencyId },
    include: { fromTask: { select: { projectId: true } } },
  });
  if (!dependency) throw notFoundDependency();
  await scopedProject(ctx, dependency.fromTask.projectId);
  if (!can(ctx, "task.update")) throw forbidden("اجازه حذف وابستگی را ندارید.");
  await db.taskDependency.delete({ where: { id: dependencyId } });
}

function notFoundDependency() {
  return validationError("وابستگی یافت نشد.");
}

/* ------------------------------------------------------------------ */
/* My Work                                                             */
/* ------------------------------------------------------------------ */

export type MyWorkBucket = "overdue" | "today" | "week" | "upcoming" | "nodate" | "done";

export async function getMyWork(ctx: OrgContext) {
  const today = startOfToday();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  const weekEnd = new Date(today.getTime() + 7 * 86_400_000);

  const openTasks = await db.task.findMany({
    where: { assigneeId: ctx.user.id, archivedAt: null, completedAt: null, project: { organizationId: ctx.organization.id } },
    include: {
      ...taskListInclude,
      project: { select: { id: true, name: true, key: true, color: true } },
    },
    orderBy: [{ priority: "desc" }, { dueDate: "asc" }],
    take: 300,
  });

  const recentDone = await db.task.findMany({
    where: {
      assigneeId: ctx.user.id,
      completedAt: { gte: new Date(today.getTime() - 7 * 86_400_000) },
      project: { organizationId: ctx.organization.id },
    },
    include: {
      ...taskListInclude,
      project: { select: { id: true, name: true, key: true, color: true } },
    },
    orderBy: { completedAt: "desc" },
    take: 20,
  });

  const buckets: Record<MyWorkBucket, typeof openTasks> = {
    overdue: [],
    today: [],
    week: [],
    upcoming: [],
    nodate: [],
    done: recentDone,
  };

  for (const task of openTasks) {
    if (!task.dueDate) buckets.nodate.push(task);
    else if (task.dueDate < today) buckets.overdue.push(task);
    else if (task.dueDate < tomorrow) buckets.today.push(task);
    else if (task.dueDate < weekEnd) buckets.week.push(task);
    else buckets.upcoming.push(task);
  }

  return { buckets, total: openTasks.length };
}

/* ------------------------------------------------------------------ */
/* Task detail / options                                               */
/* ------------------------------------------------------------------ */

export async function getTaskDetail(ctx: OrgContext, taskId: string) {
  const { task, project } = await scopedTask(ctx, taskId);

  const full = await db.task.findUnique({
    where: { id: task.id },
    include: {
      status: true,
      assignee: { select: { id: true, name: true, avatarColor: true, jobTitle: true } },
      creator: { select: { id: true, name: true, avatarColor: true } },
      labels: { include: { label: true } },
      watchers: { include: { user: { select: { id: true, name: true, avatarColor: true } } } },
      subtasks: { include: taskListInclude, orderBy: { createdAt: "asc" } },
      parentTask: { select: { id: true, title: true } },
      milestone: { select: { id: true, name: true } },
      project: { select: { id: true, name: true, key: true, color: true, organizationId: true } },
      dependenciesFrom: {
        include: { toTask: { select: { id: true, title: true, status: { select: { name: true, category: true } } } } },
      },
      dependenciesTo: {
        include: { fromTask: { select: { id: true, title: true, status: { select: { name: true, category: true } } } } },
      },
      _count: { select: { comments: true, files: true } },
    },
  });
  if (!full) throw validationError("تسک یافت نشد.");

  const [statuses, members, milestones, labels, comments] = await Promise.all([
    db.taskStatus.findMany({ where: { projectId: project.id }, orderBy: { sortOrder: "asc" } }),
    db.membership.findMany({
      where: { organizationId: ctx.organization.id, status: "ACTIVE", role: { notIn: ["CLIENT", "GUEST"] } },
      include: { user: { select: { id: true, name: true, avatarColor: true } } },
    }),
    db.milestone.findMany({ where: { projectId: project.id }, select: { id: true, name: true }, orderBy: { sortOrder: "asc" } }),
    db.label.findMany({
      where: { organizationId: ctx.organization.id, OR: [{ projectId: null }, { projectId: project.id }] },
      orderBy: { name: "asc" },
    }),
    db.comment.findMany({
      where: { taskId: task.id, parentId: null, deletedAt: null },
      orderBy: { createdAt: "asc" },
      include: {
        author: { select: { id: true, name: true, avatarColor: true } },
        reactions: { select: { emoji: true, userId: true } },
        replies: {
          where: { deletedAt: null },
          include: { author: { select: { id: true, name: true, avatarColor: true } } },
          orderBy: { createdAt: "asc" },
        },
      },
    }),
  ]);

  return {
    task: full,
    project,
    statuses,
    members: members.map((m) => m.user),
    milestones,
    labels,
    comments,
    canEdit: can(ctx, "task.update"),
    canDelete: can(ctx, "task.delete"),
    isClient: ctx.isClient,
  };
}

export async function getTaskFormOptions(ctx: OrgContext, projectId: string) {
  const project = await scopedProject(ctx, projectId);
  const [statuses, members, milestones, labels, parents] = await Promise.all([
    db.taskStatus.findMany({ where: { projectId: project.id }, orderBy: { sortOrder: "asc" } }),
    db.membership.findMany({
      where: { organizationId: ctx.organization.id, status: "ACTIVE", role: { notIn: ["CLIENT", "GUEST"] } },
      include: { user: { select: { id: true, name: true, avatarColor: true } } },
    }),
    db.milestone.findMany({ where: { projectId: project.id }, select: { id: true, name: true }, orderBy: { sortOrder: "asc" } }),
    db.label.findMany({
      where: { organizationId: ctx.organization.id, OR: [{ projectId: null }, { projectId: project.id }] },
      orderBy: { name: "asc" },
    }),
    db.task.findMany({ where: { projectId: project.id, parentTaskId: null }, select: { id: true, title: true }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  return {
    project,
    statuses,
    members: members.map((m) => m.user),
    milestones,
    labels,
    parents,
    canCreate: can(ctx, "task.create"),
  };
}

/** Category-wide stats used by dashboards. */
export async function getTaskCategoryCounts(ctx: OrgContext, projectIds?: string[]) {
  const tasks = await db.task.findMany({
    where: {
      archivedAt: null,
      project: {
        organizationId: ctx.organization.id,
        ...(projectIds ? { id: { in: projectIds } } : {}),
        ...(ctx.isClient ? { clientId: ctx.membership.clientId ?? "__none__" } : {}),
      },
      ...(ctx.isClient ? { clientVisible: true } : {}),
    },
    select: { status: { select: { category: true } }, dueDate: true, completedAt: true, assigneeId: true },
  });

  const byCategory: Record<TaskStatusCategory, number> = {
    BACKLOG: 0,
    TODO: 0,
    IN_PROGRESS: 0,
    REVIEW: 0,
    BLOCKED: 0,
    DONE: 0,
  };
  const now = new Date();
  let overdue = 0;
  let mine = 0;
  for (const task of tasks) {
    byCategory[task.status.category] += 1;
    if (task.status.category !== "DONE" && task.dueDate && task.dueDate < now) overdue += 1;
    if (task.assigneeId === ctx.user.id && task.status.category !== "DONE") mine += 1;
  }
  return { total: tasks.length, byCategory, overdue, mine };
}
