import "server-only";
import { db } from "@/lib/db";
import { toNumber } from "@/lib/format";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { getMyWork, getTaskCategoryCounts } from "./tasks";
import { getUpcomingMilestones } from "./milestones";
import { unreadNotificationCount } from "./notifications";
import { readSettings } from "./organizations";
import { computeWorkload } from "@/modules/workload/capacity";

export async function getDashboardData(ctx: OrgContext) {
  const now = new Date();
  const weekAhead = new Date(now.getTime() + 7 * 86_400_000);
  const projectAccess = ctx.isClient ? { clientId: ctx.membership.clientId ?? "__none__" } : {};

  const [projects, counts, myWork, milestones, unread, activity, pendingApprovals, upcomingTasks, members, openTasks] =
    await Promise.all([
      db.project.findMany({
        where: {
          organizationId: ctx.organization.id,
          status: { notIn: ["ARCHIVED"] },
          ...projectAccess,
        },
        orderBy: [{ health: "asc" }, { updatedAt: "desc" }],
        take: 8,
        include: {
          client: { select: { id: true, name: true } },
          taskStatuses: { select: { id: true, category: true } },
          _count: { select: { tasks: true, members: true } },
        },
      }),
      getTaskCategoryCounts(ctx),
      getMyWork(ctx),
      getUpcomingMilestones(ctx, 30),
      unreadNotificationCount(ctx),
      db.activity.findMany({
        where: { organizationId: ctx.organization.id },
        orderBy: { createdAt: "desc" },
        take: 12,
        include: {
          actor: { select: { id: true, name: true, avatarColor: true } },
          project: { select: { id: true, name: true, color: true } },
        },
      }),
      db.approval.count({
        where: {
          organizationId: ctx.organization.id,
          status: "PENDING",
          ...(ctx.isClient ? { clientId: ctx.membership.clientId ?? "__none__" } : {}),
        },
      }),
      db.task.findMany({
        where: {
          archivedAt: null,
          dueDate: { gte: now, lte: weekAhead },
          status: { category: { not: "DONE" } },
          ...(ctx.isClient ? { clientVisible: true } : {}),
          project: { organizationId: ctx.organization.id, status: { notIn: ["ARCHIVED"] }, ...projectAccess },
        },
        orderBy: { dueDate: "asc" },
        take: 8,
        include: {
          assignee: { select: { id: true, name: true, avatarColor: true } },
          status: { select: { name: true, category: true } },
          project: { select: { id: true, name: true, color: true } },
        },
      }),
      db.membership.findMany({
        where: { organizationId: ctx.organization.id, status: "ACTIVE", role: { notIn: ["CLIENT", "GUEST"] } },
        include: { user: { select: { id: true, name: true, avatarColor: true, jobTitle: true } } },
      }),
      db.task.findMany({
        where: {
          archivedAt: null,
          status: { category: { not: "DONE" } },
          assigneeId: { not: null },
          project: { organizationId: ctx.organization.id, status: { notIn: ["ARCHIVED"] } },
        },
        select: {
          id: true,
          title: true,
          assigneeId: true,
          estimateMinutes: true,
          startDate: true,
          dueDate: true,
          status: { select: { category: true } },
        },
        take: 2000,
      }),
    ]);

  const workload = computeWorkload({
    members: members.map((m) => ({
      id: m.userId,
      name: m.user.name,
      avatarColor: m.user.avatarColor,
      jobTitle: m.user.jobTitle,
      capacityHoursPerWeek: m.capacityHoursPerWeek,
    })),
    tasks: openTasks
      .filter((t) => t.assigneeId)
      .map((t) => ({
        id: t.id,
        title: t.title,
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

  const healthCounts = { HEALTHY: 0, AT_RISK: 0, CRITICAL: 0, UNKNOWN: 0 };
  for (const project of projects) healthCounts[project.health] += 1;

  const settings = readSettings(ctx.organization.settings);
  const financeVisible = can(ctx, "finance.view");
  let finance: { revenue: number; cost: number; pendingExpenses: number } | null = null;
  if (financeVisible) {
    const [contracts, expenses, timeEntries] = await Promise.all([
      db.project.aggregate({
        where: { organizationId: ctx.organization.id, status: { notIn: ["ARCHIVED"] } },
        _sum: { contractValue: true },
      }),
      db.expense.aggregate({
        where: { organizationId: ctx.organization.id, status: "APPROVED" },
        _sum: { amount: true },
      }),
      db.timeEntry.aggregate({
        where: { organizationId: ctx.organization.id },
        _sum: { minutes: true },
      }),
    ]);
    const pending = await db.expense.aggregate({
      where: { organizationId: ctx.organization.id, status: "PENDING" },
      _sum: { amount: true },
    });
    const labor = Math.round(((timeEntries._sum.minutes ?? 0) / 60) * settings.laborHourlyRate);
    finance = {
      revenue: toNumber(contracts._sum.contractValue),
      cost: labor + toNumber(expenses._sum.amount),
      pendingExpenses: toNumber(pending._sum.amount),
    };
  }

  return {
    projects,
    counts,
    myWork,
    milestones,
    unread,
    activity,
    pendingApprovals,
    upcomingTasks,
    workload,
    healthCounts,
    finance,
    isClient: ctx.isClient,
    orgName: ctx.organization.name,
  };
}

export async function getWorkloadSnapshot(ctx: OrgContext, options: { projectId?: string; days?: number } = {}) {
  const now = new Date();
  const rangeEnd = new Date(now.getTime() + (options.days ?? 21) * 86_400_000);

  const [members, tasks] = await Promise.all([
    db.membership.findMany({
      where: { organizationId: ctx.organization.id, status: "ACTIVE", role: { notIn: ["CLIENT", "GUEST"] } },
      include: { user: { select: { id: true, name: true, avatarColor: true, jobTitle: true } } },
    }),
    db.task.findMany({
      where: {
        archivedAt: null,
        status: { category: { not: "DONE" } },
        assigneeId: { not: null },
        project: {
          organizationId: ctx.organization.id,
          status: { notIn: ["ARCHIVED", "COMPLETED"] },
          ...(options.projectId ? { id: options.projectId } : {}),
        },
      },
      select: {
        id: true,
        title: true,
        assigneeId: true,
        estimateMinutes: true,
        startDate: true,
        dueDate: true,
        status: { select: { category: true } },
        project: { select: { id: true, name: true, color: true } },
      },
    }),
  ]);

  const workload = computeWorkload({
    members: members.map((m) => ({
      id: m.userId,
      name: m.user.name,
      avatarColor: m.user.avatarColor,
      jobTitle: m.user.jobTitle,
      capacityHoursPerWeek: m.capacityHoursPerWeek,
    })),
    tasks: tasks
      .filter((t) => t.assigneeId)
      .map((t) => ({
        id: t.id,
        title: t.title,
        assigneeId: t.assigneeId as string,
        estimateMinutes: t.estimateMinutes,
        startDate: t.startDate,
        dueDate: t.dueDate,
        category: t.status.category,
      })),
    workingDays: ctx.organization.workingDays,
    rangeStart: now,
    rangeEnd,
    now,
  });

  return { workload, tasks, projects: groupByProject(tasks) };
}

function groupByProject(tasks: { project: { id: string; name: string; color: string } }[]) {
  const map = new Map<string, { id: string; name: string; color: string }>();
  for (const task of tasks) map.set(task.project.id, task.project);
  return Array.from(map.values());
}
