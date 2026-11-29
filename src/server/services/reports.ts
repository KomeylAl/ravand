import "server-only";
import { db } from "@/lib/db";
import { forbidden } from "@/lib/errors";
import { toNumber } from "@/lib/format";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { readSettings } from "./organizations";
import { computeWorkload } from "@/modules/workload/capacity";
import { computeProfitability } from "@/modules/finance/profitability";

const WEEK = 7 * 86_400_000;

function weekStart(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  // Persian week starts Saturday
  const shift = (d.getUTCDay() + 1) % 7;
  return new Date(d.getTime() - shift * 86_400_000);
}

export async function getExecutiveReport(ctx: OrgContext) {
  if (!can(ctx, "report.view")) throw forbidden("دسترسی به گزارش‌ها برای شما فعال نیست.");
  const settings = readSettings(ctx.organization.settings);
  const financeVisible = can(ctx, "finance.view");

  const [projects, tasks, milestones, members, timeGroups, expenseGroups, approvals] = await Promise.all([
    db.project.findMany({
      where: { organizationId: ctx.organization.id, status: { notIn: ["ARCHIVED"] } },
      select: {
        id: true,
        name: true,
        key: true,
        color: true,
        status: true,
        health: true,
        dueDate: true,
        startDate: true,
        contractValue: true,
        plannedCost: true,
        currency: true,
        manager: { select: { name: true } },
        client: { select: { name: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.task.findMany({
      where: { archivedAt: null, project: { organizationId: ctx.organization.id, status: { notIn: ["ARCHIVED"] } } },
      select: {
        id: true,
        projectId: true,
        status: { select: { category: true } },
        completedAt: true,
        dueDate: true,
        estimateMinutes: true,
        assigneeId: true,
        createdAt: true,
      },
    }),
    db.milestone.findMany({
      where: { project: { organizationId: ctx.organization.id, status: { notIn: ["ARCHIVED"] } } },
      select: { id: true, name: true, projectId: true, dueDate: true, completedAt: true, status: true },
    }),
    db.membership.findMany({
      where: { organizationId: ctx.organization.id, status: "ACTIVE", role: { notIn: ["CLIENT", "GUEST"] } },
      include: { user: { select: { id: true, name: true, avatarColor: true, jobTitle: true } } },
    }),
    db.timeEntry.groupBy({ by: ["projectId"], where: { organizationId: ctx.organization.id }, _sum: { minutes: true } }),
    db.expense.groupBy({
      by: ["projectId", "status"],
      where: { organizationId: ctx.organization.id },
      _sum: { amount: true },
    }),
    db.approval.groupBy({
      by: ["status"],
      where: { organizationId: ctx.organization.id },
      _count: { _all: true },
    }),
  ]);

  const now = new Date();
  const projectRows = projects.map((project) => {
    const projectTasks = tasks.filter((t) => t.projectId === project.id);
    const done = projectTasks.filter((t) => t.status.category === "DONE").length;
    const overdue = projectTasks.filter((t) => t.status.category !== "DONE" && t.dueDate && t.dueDate < now).length;
    const minutes = timeGroups.find((t) => t.projectId === project.id)?._sum.minutes ?? 0;
    const approvedExpenses = toNumber(
      expenseGroups.find((e) => e.projectId === project.id && e.status === "APPROVED")?._sum.amount,
    );
    const profitability = computeProfitability({
      contractValue: toNumber(project.contractValue),
      plannedCost: toNumber(project.plannedCost),
      laborMinutes: minutes,
      hourlyCostRate: settings.laborHourlyRate,
      expenses: approvedExpenses,
    });
    return {
      project,
      total: projectTasks.length,
      done,
      overdue,
      progress: projectTasks.length > 0 ? Math.round((done / projectTasks.length) * 100) : 0,
      minutes,
      profitability,
    };
  });

  const openTasks = tasks.filter((t) => t.status.category !== "DONE" && t.assigneeId);
  const workload = computeWorkload({
    members: members.map((m) => ({
      id: m.userId,
      name: m.user.name,
      avatarColor: m.user.avatarColor,
      jobTitle: m.user.jobTitle,
      capacityHoursPerWeek: m.capacityHoursPerWeek,
    })),
    tasks: openTasks.map((t) => ({
      id: t.id,
      title: "",
      assigneeId: t.assigneeId as string,
      estimateMinutes: t.estimateMinutes,
      startDate: null,
      dueDate: t.dueDate,
      category: t.status.category,
    })),
    workingDays: ctx.organization.workingDays,
    rangeStart: now,
    rangeEnd: new Date(now.getTime() + 14 * 86_400_000),
    now,
  });

  const weeks: { start: Date; created: number; completed: number }[] = [];
  for (let i = 7; i >= 0; i -= 1) {
    const start = weekStart(new Date(now.getTime() - i * WEEK));
    weeks.push({ start, created: 0, completed: 0 });
  }
  for (const week of weeks) {
    const end = new Date(week.start.getTime() + WEEK);
    week.created = tasks.filter((t) => t.createdAt >= week.start && t.createdAt < end).length;
    week.completed = tasks.filter((t) => t.completedAt && t.completedAt >= week.start && t.completedAt < end).length;
  }

  const completedMilestones = milestones.filter((m) => m.status === "COMPLETED" || m.completedAt);
  const lateMilestones = completedMilestones.filter(
    (m) => m.dueDate && m.completedAt && m.completedAt > m.dueDate,
  ).length;

  const totals = projectRows.reduce(
    (acc, row) => ({
      revenue: acc.revenue + row.profitability.revenue,
      cost: acc.cost + row.profitability.actualCost,
      profit: acc.profit + row.profitability.profit,
    }),
    { revenue: 0, cost: 0, profit: 0 },
  );

  return {
    projects: projectRows,
    weeks,
    workload,
    milestones: {
      total: milestones.length,
      completed: completedMilestones.length,
      late: lateMilestones,
      upcoming: milestones
        .filter((m) => m.status !== "COMPLETED" && m.dueDate)
        .sort((a, b) => (a.dueDate as Date).getTime() - (b.dueDate as Date).getTime())
        .slice(0, 8),
    },
    approvals: approvals.reduce<Record<string, number>>((acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    }, {}),
    financeVisible,
    totals: {
      ...totals,
      marginPercent: totals.revenue > 0 ? (totals.profit / totals.revenue) * 100 : null,
    },
    settings,
  };
}
