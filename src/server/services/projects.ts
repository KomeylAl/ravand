import "server-only";
import { Prisma, type Project, type ProjectHealth } from "@prisma/client";
import { db } from "@/lib/db";
import { conflict, forbidden, notFound, validationError } from "@/lib/errors";
import { toNumber } from "@/lib/format";
import type { z } from "zod";
import type { projectSchema, updateProjectSchema } from "@/lib/validation";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { scopedProject } from "./guards";
import { assertMemberOfOrg } from "@/server/auth/context";
import { DEFAULT_TASK_STATUSES, readSettings } from "./organizations";
import { ACTIVITY, audit, notify, recordActivity } from "./activity";
import { evaluateProjectHealth, projectProgressFromTasks, type HealthSignal } from "@/modules/projects/health";
import { computeWorkload } from "@/modules/workload/capacity";

export type CreateProjectInput = z.infer<typeof projectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;

const PRIVILEGED = new Set(["OWNER", "ADMIN", "PROJECT_MANAGER", "TEAM_LEAD"]);

export type ProjectListItem = Project & {
  client: { id: string; name: string } | null;
  team: { id: string; name: string; color: string } | null;
  manager: { id: string; name: string; avatarColor: string } | null;
  members: { user: { id: string; name: string; avatarColor: string } }[];
  taskStats: { total: number; done: number; overdue: number; blocked: number; progress: number };
};

export type ProjectFilters = {
  search?: string;
  status?: string;
  health?: string;
  clientId?: string;
  teamId?: string;
  view?: "active" | "archived" | "all";
  sort?: "updated" | "due" | "name" | "health";
  page?: number;
  pageSize?: number;
};

function visibilityWhere(ctx: OrgContext): Prisma.ProjectWhereInput {
  if (ctx.isClient) {
    return ctx.membership.clientId ? { clientId: ctx.membership.clientId } : { id: "__none__" };
  }
  if (PRIVILEGED.has(ctx.role)) return {};
  return {
    OR: [{ visibility: "ORGANIZATION" }, { members: { some: { userId: ctx.user.id } } }],
  };
}

export async function listProjects(ctx: OrgContext, filters: ProjectFilters = {}) {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(60, Math.max(6, filters.pageSize ?? 12));
  const view = filters.view ?? "active";

  const where: Prisma.ProjectWhereInput = {
    organizationId: ctx.organization.id,
    AND: [
      visibilityWhere(ctx),
      view === "archived"
        ? { status: "ARCHIVED" }
        : view === "all"
          ? {}
          : { status: { not: "ARCHIVED" } },
    ],
    ...(filters.search
      ? {
          OR: [
            { name: { contains: filters.search, mode: "insensitive" } },
            { key: { contains: filters.search, mode: "insensitive" } },
            { description: { contains: filters.search, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(filters.status && filters.status !== "ALL"
      ? { status: filters.status as Project["status"] }
      : {}),
    ...(filters.health && filters.health !== "ALL"
      ? { health: filters.health as ProjectHealth }
      : {}),
    ...(filters.clientId ? { clientId: filters.clientId } : {}),
    ...(filters.teamId ? { teamId: filters.teamId } : {}),
  };

  const orderBy: Prisma.ProjectOrderByWithRelationInput =
    filters.sort === "due"
      ? { dueDate: { sort: "asc", nulls: "last" } }
      : filters.sort === "name"
        ? { name: "asc" }
        : filters.sort === "health"
          ? { health: "asc" }
          : { updatedAt: "desc" };

  const [total, rows] = await Promise.all([
    db.project.count({ where }),
    db.project.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        client: { select: { id: true, name: true } },
        team: { select: { id: true, name: true, color: true } },
        manager: { select: { id: true, name: true, avatarColor: true } },
        taskStatuses: { select: { id: true, category: true } },
        members: {
          take: 5,
          orderBy: { createdAt: "asc" },
          include: { user: { select: { id: true, name: true, avatarColor: true } } },
        },
      },
    }),
  ]);

  const projectIds = rows.map((r) => r.id);
  const taskRows =
    projectIds.length > 0
      ? await db.task.findMany({
          where: { projectId: { in: projectIds }, archivedAt: null },
          select: { projectId: true, statusId: true, dueDate: true },
        })
      : [];

  const now = new Date();
  const stats = new Map<string, { total: number; done: number; overdue: number; blocked: number }>();
  for (const project of rows) stats.set(project.id, { total: 0, done: 0, overdue: 0, blocked: 0 });
  const categories = new Map<string, string>();
  for (const project of rows) {
    for (const status of project.taskStatuses) categories.set(status.id, status.category);
  }
  for (const task of taskRows) {
    const stat = stats.get(task.projectId);
    if (!stat) continue;
    const category = categories.get(task.statusId) ?? "TODO";
    stat.total += 1;
    if (category === "DONE") stat.done += 1;
    else if (task.dueDate && task.dueDate < now) stat.overdue += 1;
    if (category === "BLOCKED") stat.blocked += 1;
  }

  const items: ProjectListItem[] = rows.map((project) => {
    const stat = stats.get(project.id) ?? { total: 0, done: 0, overdue: 0, blocked: 0 };
    return {
      ...project,
      taskStats: { ...stat, progress: projectProgressFromTasks(stat.done, stat.total) },
    };
  });

  return { items, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export type ProjectFormOptions = Awaited<ReturnType<typeof getProjectFormOptions>>;

export async function getProjectFormOptions(ctx: OrgContext) {
  const [clients, teams, members] = await Promise.all([
    db.client.findMany({
      where: { organizationId: ctx.organization.id },
      select: { id: true, name: true, company: true },
      orderBy: { name: "asc" },
    }),
    db.team.findMany({
      where: { organizationId: ctx.organization.id },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    db.membership.findMany({
      where: {
        organizationId: ctx.organization.id,
        status: "ACTIVE",
        role: { notIn: ["CLIENT", "GUEST"] },
      },
      select: {
        userId: true,
        user: { select: { id: true, name: true, avatarColor: true, jobTitle: true } },
      },
      orderBy: { user: { name: "asc" } },
    }),
  ]);
  return {
    clients,
    teams,
    members: members.map((m) => m.user),
  };
}

async function assertProjectRelations(
  ctx: OrgContext,
  input: { clientId?: string | null; teamId?: string | null; managerId?: string | null; memberIds?: string[] },
) {
  if (input.clientId) {
    const client = await db.client.findFirst({
      where: { id: input.clientId, organizationId: ctx.organization.id },
      select: { id: true },
    });
    if (!client) throw validationError("مشتری انتخاب‌شده در این سازمان وجود ندارد.", {
      clientId: ["مشتری نامعتبر است."],
    });
  }
  if (input.teamId) {
    const team = await db.team.findFirst({
      where: { id: input.teamId, organizationId: ctx.organization.id },
      select: { id: true },
    });
    if (!team) throw validationError("تیم انتخاب‌شده در این سازمان وجود ندارد.", {
      teamId: ["تیم نامعتبر است."],
    });
  }
  if (input.managerId) {
    const membership = await assertMemberOfOrg(ctx.organization.id, input.managerId);
    if (!membership) throw validationError("مدیر پروژه باید عضو فعال سازمان باشد.", {
      managerId: ["عضو نامعتبر است."],
    });
  }
  for (const userId of input.memberIds ?? []) {
    const membership = await assertMemberOfOrg(ctx.organization.id, userId);
    if (!membership) {
      throw validationError("یکی از اعضای انتخاب‌شده عضو این سازمان نیست.", {
        memberIds: ["عضو نامعتبر است."],
      });
    }
  }
}

export async function createProject(ctx: OrgContext, input: CreateProjectInput) {
  if (!can(ctx, "project.create")) throw forbidden("اجازه ساخت پروژه را ندارید.");
  await assertProjectRelations(ctx, input);

  const memberIds = Array.from(new Set([ctx.user.id, ...(input.managerId ? [input.managerId] : []), ...input.memberIds]));

  try {
    const project = await db.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          organizationId: ctx.organization.id,
          name: input.name,
          key: input.key,
          description: input.description,
          status: input.status,
          priority: input.priority,
          visibility: input.visibility,
          color: input.color,
          clientId: input.clientId,
          teamId: input.teamId,
          ownerId: ctx.user.id,
          managerId: input.managerId,
          startDate: input.startDate,
          dueDate: input.dueDate,
          contractValue: input.contractValue ?? null,
          plannedCost: input.plannedCost ?? null,
          currency: input.currency || ctx.organization.currency,
          taskStatuses: {
            create: DEFAULT_TASK_STATUSES.map((status, index) => ({
              name: status.name,
              category: status.category,
              color: status.color,
              sortOrder: index,
            })),
          },
          members: {
            create: memberIds.map((userId) => ({
              userId,
              role: userId === ctx.user.id ? "OWNER" : userId === input.managerId ? "MANAGER" : "MEMBER",
            })),
          },
        },
      });
      await tx.activity.create({
        data: {
          organizationId: ctx.organization.id,
          projectId: created.id,
          actorId: ctx.user.id,
          type: ACTIVITY.PROJECT_CREATED,
          data: { name: created.name, key: created.key, status: created.status },
        },
      });
      await tx.auditLog.create({
        data: {
          organizationId: ctx.organization.id,
          actorId: ctx.user.id,
          action: "project.create",
          entityType: "Project",
          entityId: created.id,
          metadata: { key: created.key },
        },
      });
      return created;
    });

    if (input.managerId && input.managerId !== ctx.user.id) {
      await notify({
        organizationId: ctx.organization.id,
        userIds: [input.managerId],
        actorId: ctx.user.id,
        type: "SYSTEM",
        title: `مدیریت پروژه «${project.name}» به شما سپرده شد`,
        href: `/projects/${project.id}`,
        entityType: "Project",
        entityId: project.id,
      });
    }
    return project;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("کلید پروژه تکراری است. کلید دیگری انتخاب کنید.");
    }
    throw error;
  }
}

export async function updateProject(ctx: OrgContext, input: UpdateProjectInput) {
  const existing = await scopedProject(ctx, input.id);
  const isManager = existing.managerId === ctx.user.id || existing.ownerId === ctx.user.id;
  if (!can(ctx, "project.update") && !isManager) {
    throw forbidden("اجازه ویرایش این پروژه را ندارید.");
  }
  await assertProjectRelations(ctx, input);

  const data: Prisma.ProjectUncheckedUpdateInput = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.description !== undefined) data.description = input.description;
  if (input.status !== undefined) data.status = input.status;
  if (input.priority !== undefined) data.priority = input.priority;
  if (input.visibility !== undefined) data.visibility = input.visibility;
  if (input.color !== undefined) data.color = input.color;
  if (input.clientId !== undefined) data.clientId = input.clientId;
  if (input.teamId !== undefined) data.teamId = input.teamId;
  if (input.managerId !== undefined) data.managerId = input.managerId;
  if (input.startDate !== undefined) data.startDate = input.startDate;
  if (input.dueDate !== undefined) data.dueDate = input.dueDate;
  if (input.contractValue !== undefined) data.contractValue = input.contractValue ?? null;
  if (input.plannedCost !== undefined) data.plannedCost = input.plannedCost ?? null;
  if (input.currency !== undefined) data.currency = input.currency;

  if (input.status !== undefined) {
    if (input.status === "COMPLETED" && existing.status !== "COMPLETED") data.completedAt = new Date();
    if (input.status !== "COMPLETED") data.completedAt = null;
  }

  const project = await db.$transaction(async (tx) => {
    const updated = await tx.project.update({ where: { id: existing.id }, data });
    if (input.memberIds !== undefined) {
      // Keep the acting user, the owner and the manager. Members added after the
      // form was rendered (not in knownMemberIds) are preserved so a stale form
      // can never silently drop them.
      const required = new Set(
        [ctx.user.id, existing.ownerId, input.managerId ?? existing.managerId, ...input.memberIds].filter(
          (value): value is string => Boolean(value),
        ),
      );
      const current = await tx.projectMember.findMany({
        where: { projectId: existing.id },
        select: { userId: true },
      });
      const known = new Set(input.knownMemberIds ?? current.map((member) => member.userId));
      const concurrentlyAdded = current
        .map((member) => member.userId)
        .filter((userId) => !known.has(userId));
      const ids = Array.from(new Set([...required, ...concurrentlyAdded]));
      await tx.projectMember.deleteMany({
        where: { projectId: existing.id, userId: { notIn: ids } },
      });
      await tx.projectMember.createMany({
        data: ids.map((userId) => ({ projectId: existing.id, userId })),
        skipDuplicates: true,
      });
    }
    await tx.activity.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: existing.id,
        actorId: ctx.user.id,
        type: ACTIVITY.PROJECT_UPDATED,
        data: { name: updated.name, from: existing.status, to: updated.status },
      },
    });
    return updated;
  });

  return project;
}

export async function archiveProject(ctx: OrgContext, projectId: string, archive = true) {
  const project = await scopedProject(ctx, projectId);
  if (!can(ctx, "project.archive")) throw forbidden("اجازه بایگانی پروژه را ندارید.");
  const updated = await db.project.update({
    where: { id: project.id },
    data: archive
      ? { status: "ARCHIVED", archivedAt: new Date() }
      : { status: "ACTIVE", archivedAt: null },
  });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: archive ? ACTIVITY.PROJECT_ARCHIVED : ACTIVITY.PROJECT_UPDATED,
    projectId: project.id,
    data: { name: project.name, archived: archive },
  });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: archive ? "project.archive" : "project.restore",
    entityType: "Project",
    entityId: project.id,
  });
  return updated;
}

export async function deleteProject(ctx: OrgContext, projectId: string) {
  const project = await scopedProject(ctx, projectId);
  if (!can(ctx, "project.delete")) throw forbidden("اجازه حذف پروژه را ندارید.");
  await db.project.delete({ where: { id: project.id } });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "project.delete",
    entityType: "Project",
    entityId: project.id,
    metadata: { key: project.key },
  });
}

/* ------------------------------------------------------------------ */
/* Health                                                              */
/* ------------------------------------------------------------------ */

async function projectMemberCapacity(ctx: OrgContext, memberUserIds: string[]) {
  if (memberUserIds.length === 0) return [];
  const memberships = await db.membership.findMany({
    where: {
      organizationId: ctx.organization.id,
      userId: { in: memberUserIds },
      status: "ACTIVE",
    },
    include: { user: { select: { id: true, name: true, avatarColor: true, jobTitle: true } } },
  });
  return memberships.map((m) => ({
    id: m.userId,
    name: m.user.name,
    avatarColor: m.user.avatarColor,
    jobTitle: m.user.jobTitle,
    capacityHoursPerWeek: m.capacityHoursPerWeek,
  }));
}

export type ProjectHealthReport = {
  health: ProjectHealth;
  score: number;
  signals: HealthSignal[];
  refreshedAt: Date;
};

export async function recomputeProjectHealth(ctx: OrgContext, projectId: string): Promise<ProjectHealthReport> {
  const project = await db.project.findFirst({
    where: { id: projectId, organizationId: ctx.organization.id },
    include: {
      members: { select: { userId: true } },
      milestones: { select: { id: true, name: true, dueDate: true, status: true } },
    },
  });
  if (!project) throw notFound("پروژه یافت نشد.");

  const now = new Date();
  const [tasks, approvals, expenses, timeAgg] = await Promise.all([
    db.task.findMany({
      where: { projectId: project.id, archivedAt: null },
      select: {
        id: true,
        statusId: true,
        dueDate: true,
        startDate: true,
        estimateMinutes: true,
        assigneeId: true,
        milestoneId: true,
        status: { select: { category: true } },
      },
    }),
    db.approval.findMany({
      where: { projectId: project.id, status: "PENDING" },
      select: { createdAt: true },
    }),
    db.expense.aggregate({
      where: { projectId: project.id, status: "APPROVED" },
      _sum: { amount: true },
    }),
    db.timeEntry.aggregate({ where: { projectId: project.id }, _sum: { minutes: true } }),
  ]);

  const openTasks = tasks.filter((t) => t.status.category !== "DONE");
  const doneCount = tasks.length - openTasks.length;
  const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < now);
  const blocked = openTasks.filter((t) => t.status.category === "BLOCKED");
  const progress = projectProgressFromTasks(doneCount, tasks.length);

  const milestoneInputs = project.milestones.map((milestone) => {
    const related = tasks.filter((t) => t.milestoneId === milestone.id);
    const done = related.filter((t) => t.status.category === "DONE").length;
    return {
      name: milestone.name,
      dueDate: milestone.dueDate,
      status: milestone.status,
      progress: projectProgressFromTasks(done, related.length),
    };
  });

  const oldestApproval = approvals.reduce<Date | null>(
    (oldest, current) => (!oldest || current.createdAt < oldest ? current.createdAt : oldest),
    null,
  );
  const oldestApprovalDays = oldestApproval
    ? Math.floor((now.getTime() - oldestApproval.getTime()) / 86_400_000)
    : 0;

  const settings = readSettings(ctx.organization.settings);
  const laborMinutes = timeAgg._sum.minutes ?? 0;
  const laborCost = Math.round((laborMinutes / 60) * settings.laborHourlyRate);
  const externalCost = toNumber(expenses._sum.amount);
  const costIncurred = laborCost + externalCost;

  const memberIds = project.members.map((m) => m.userId);
  const members = await projectMemberCapacity(ctx, memberIds);
  const assignees = new Set(memberIds);
  const workload = computeWorkload({
    members,
    tasks: openTasks
      .filter((t) => t.assigneeId && assignees.has(t.assigneeId) && t.estimateMinutes > 0)
      .map((t) => ({
        id: t.id,
        title: "",
        assigneeId: t.assigneeId as string,
        estimateMinutes: t.estimateMinutes,
        startDate: t.startDate,
        dueDate: t.dueDate,
        category: t.status.category,
      })),
    workingDays: ctx.organization.workingDays,
    rangeStart: now,
    rangeEnd: new Date(now.getTime() + 14 * 86_400_000),
    now,
  });
  const overloaded = workload.members.filter((m) => m.utilization > 95);
  const highest = workload.members.reduce((max, m) => Math.max(max, m.utilization), 0);

  const result = evaluateProjectHealth({
    status: project.status,
    dueDate: project.dueDate,
    progress,
    now,
    counts: {
      total: tasks.length,
      open: openTasks.length,
      done: doneCount,
      overdue: overdue.length,
      blocked: blocked.length,
    },
    milestones: milestoneInputs,
    pendingApprovals: approvals.length,
    oldestPendingApprovalDays: oldestApprovalDays,
    budget: {
      contractValue: project.contractValue ? toNumber(project.contractValue) : null,
      plannedCost: project.plannedCost ? toNumber(project.plannedCost) : null,
      costIncurred,
    },
    capacity: {
      overloadedMembers: overloaded.length,
      highestUtilization: Math.round(highest),
    },
  });

  await db.project.update({
    where: { id: project.id },
    data: {
      health: result.health,
      healthSignals: result.signals as unknown as Prisma.InputJsonValue,
      healthCheckedAt: now,
    },
  });

  if (project.health !== result.health && result.health !== "UNKNOWN") {
    await recordActivity({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      type: ACTIVITY.PROJECT_HEALTH_CHANGED,
      projectId: project.id,
      data: { name: project.name, from: project.health, to: result.health, score: result.score },
    });
    if (result.health !== "HEALTHY") {
      const managers = await db.membership.findMany({
        where: {
          organizationId: ctx.organization.id,
          status: "ACTIVE",
          role: { in: ["OWNER", "ADMIN", "PROJECT_MANAGER"] },
        },
        select: { userId: true },
      });
      await notify({
        organizationId: ctx.organization.id,
        userIds: managers.map((m) => m.userId),
        actorId: ctx.user.id,
        type: "PROJECT_RISK",
        title: `سلامت پروژه «${project.name}» ${result.health === "CRITICAL" ? "بحرانی" : "در معرض خطر"} شد`,
        body: result.signals[0]?.title,
        href: `/projects/${project.id}`,
        entityType: "Project",
        entityId: project.id,
      });
    }
  }

  return { ...result, refreshedAt: now };
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

export async function getProjectOverview(ctx: OrgContext, projectId: string) {
  const project = await db.project.findFirst({
    where: { id: projectId, organizationId: ctx.organization.id },
    include: {
      client: { select: { id: true, name: true } },
      team: { select: { id: true, name: true, color: true } },
      owner: { select: { id: true, name: true, avatarColor: true } },
      manager: { select: { id: true, name: true, avatarColor: true } },
      taskStatuses: { orderBy: { sortOrder: "asc" } },
      milestones: { orderBy: { dueDate: "asc" } },
      members: {
        include: { user: { select: { id: true, name: true, avatarColor: true, jobTitle: true } } },
      },
    },
  });
  if (!project) throw notFound("پروژه یافت نشد.");
  await scopedProject(ctx, project.id);

  const [tasks, approvals, timeAgg, expenseAgg, latestActivity] = await Promise.all([
    db.task.findMany({
      where: { projectId: project.id, archivedAt: null },
      select: {
        id: true,
        title: true,
        statusId: true,
        status: { select: { category: true } },
        dueDate: true,
        assigneeId: true,
      },
    }),
    db.approval.findMany({
      where: { projectId: project.id, status: "PENDING" },
      select: { id: true, title: true, createdAt: true, clientId: true },
    }),
    db.timeEntry.aggregate({ where: { projectId: project.id }, _sum: { minutes: true } }),
    db.expense.aggregate({ where: { projectId: project.id, status: "APPROVED" }, _sum: { amount: true } }),
    db.activity.findMany({
      where: { projectId: project.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { actor: { select: { id: true, name: true, avatarColor: true } } },
    }),
  ]);

  const now = new Date();
  const done = tasks.filter((t) => t.status.category === "DONE").length;
  const overdue = tasks.filter((t) => t.status.category !== "DONE" && t.dueDate && t.dueDate < now).length;

  return {
    project,
    stats: {
      total: tasks.length,
      done,
      open: tasks.length - done,
      overdue,
      progress: projectProgressFromTasks(done, tasks.length),
      pendingApprovals: approvals.length,
      minutes: timeAgg._sum.minutes ?? 0,
      approvedExpenses: toNumber(expenseAgg._sum.amount),
    },
    latestActivity,
    canEdit: can(ctx, "project.update"),
    canManageFinance: can(ctx, "finance.view"),
  };
}

/** Recomputes health for all active projects (used by dashboard and cron). */
export async function recomputeOrganizationHealth(ctx: OrgContext) {
  const projects = await db.project.findMany({
    where: { organizationId: ctx.organization.id, status: { notIn: ["ARCHIVED", "COMPLETED"] } },
    select: { id: true },
  });
  for (const project of projects) {
    try {
      await recomputeProjectHealth(ctx, project.id);
    } catch {
      // one project's failure must not block the rest of the portfolio
    }
  }
}
