import "server-only";
import type { ExpenseStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { forbidden, notFound, validationError } from "@/lib/errors";
import { toNumber } from "@/lib/format";
import type { z } from "zod";
import type {
  budgetCategorySchema,
  expenseDecisionSchema,
  expenseSchema,
  timeEntrySchema,
} from "@/lib/validation";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { readSettings } from "./organizations";
import { scopedProject, scopedTask } from "./guards";
import { ACTIVITY, notify, recordActivity } from "./activity";
import { computeProfitability, projectAtCompletion } from "@/modules/finance/profitability";

export async function listTimeEntries(
  ctx: OrgContext,
  filters: { projectId?: string; userId?: string; from?: Date; to?: Date } = {},
) {
  const seeAll = can(ctx, "finance.view");
  if (filters.projectId) await scopedProject(ctx, filters.projectId);
  return db.timeEntry.findMany({
    where: {
      organizationId: ctx.organization.id,
      ...(seeAll ? {} : { userId: ctx.user.id }),
      ...(filters.projectId ? { projectId: filters.projectId } : {}),
      ...(filters.userId && seeAll ? { userId: filters.userId } : {}),
      ...(filters.from || filters.to
        ? { date: { ...(filters.from ? { gte: filters.from } : {}), ...(filters.to ? { lte: filters.to } : {}) } }
        : {}),
    },
    orderBy: { date: "desc" },
    take: 200,
    include: {
      user: { select: { id: true, name: true, avatarColor: true } },
      project: { select: { id: true, name: true, key: true, color: true } },
      task: { select: { id: true, title: true } },
    },
  });
}

export async function logTime(ctx: OrgContext, input: z.infer<typeof timeEntrySchema>) {
  if (!can(ctx, "time.log")) throw forbidden("ثبت زمان برای شما فعال نیست.");
  const project = await scopedProject(ctx, input.projectId);
  if (input.taskId) {
    const { task } = await scopedTask(ctx, input.taskId);
    if (task.projectId !== project.id) throw validationError("تسک به این پروژه تعلق ندارد.");
  }

  const entry = await db.$transaction(async (tx) => {
    const created = await tx.timeEntry.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: project.id,
        taskId: input.taskId,
        userId: ctx.user.id,
        minutes: input.minutes,
        date: input.date,
        description: input.description,
        billable: input.billable,
      },
    });
    if (input.taskId) {
      await tx.task.update({
        where: { id: input.taskId },
        data: { actualMinutes: { increment: input.minutes } },
      });
    }
    await tx.activity.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: project.id,
        taskId: input.taskId ?? null,
        actorId: ctx.user.id,
        type: ACTIVITY.TIME_LOGGED,
        data: { minutes: input.minutes, project: project.name },
      },
    });
    return created;
  });

  return entry;
}

export async function deleteTimeEntry(ctx: OrgContext, entryId: string) {
  const entry = await db.timeEntry.findFirst({
    where: { id: entryId, organizationId: ctx.organization.id },
  });
  if (!entry) throw notFound("رکورد زمان یافت نشد.");
  if (entry.userId !== ctx.user.id && !can(ctx, "time.manage")) {
    throw forbidden("اجازه حذف این رکورد را ندارید.");
  }
  await db.$transaction(async (tx) => {
    await tx.timeEntry.delete({ where: { id: entry.id } });
    if (entry.taskId) {
      await tx.task.update({
        where: { id: entry.taskId },
        data: { actualMinutes: { decrement: entry.minutes } },
      });
    }
  });
}

/* ------------------------------------------------------------------ */
/* Expenses & budgets                                                  */
/* ------------------------------------------------------------------ */

export async function listExpenses(
  ctx: OrgContext,
  filters: { projectId?: string; status?: string } = {},
) {
  if (!can(ctx, "finance.view")) throw forbidden("دسترسی به مالی برای شما فعال نیست.");
  if (filters.projectId) await scopedProject(ctx, filters.projectId);
  return db.expense.findMany({
    where: {
      organizationId: ctx.organization.id,
      ...(filters.projectId ? { projectId: filters.projectId } : {}),
      ...(filters.status && filters.status !== "ALL" ? { status: filters.status as ExpenseStatus } : {}),
    },
    orderBy: { date: "desc" },
    take: 200,
    include: {
      project: { select: { id: true, name: true, key: true, color: true } },
      category: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true, avatarColor: true } },
    },
  });
}

export async function createExpense(ctx: OrgContext, input: z.infer<typeof expenseSchema>) {
  if (!can(ctx, "finance.manage")) throw forbidden("اجازه ثبت هزینه را ندارید.");
  const project = await scopedProject(ctx, input.projectId);
  if (input.categoryId) {
    const category = await db.budgetCategory.findFirst({
      where: { id: input.categoryId, projectId: project.id },
    });
    if (!category) throw validationError("دسته بودجه انتخاب‌شده معتبر نیست.");
  }
  const expense = await db.expense.create({
    data: {
      organizationId: ctx.organization.id,
      projectId: project.id,
      categoryId: input.categoryId,
      title: input.title,
      description: input.description,
      amount: input.amount,
      currency: input.currency,
      date: input.date,
      createdById: ctx.user.id,
      status: "PENDING",
    },
    include: { project: { select: { id: true, name: true } } },
  });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.EXPENSE_CREATED,
    projectId: project.id,
    data: { title: expense.title, amount: input.amount },
  });
  return expense;
}

export async function decideExpense(ctx: OrgContext, input: z.infer<typeof expenseDecisionSchema>) {
  if (!can(ctx, "finance.manage")) throw forbidden("اجازه تأیید هزینه را ندارید.");
  const expense = await db.expense.findFirst({
    where: { id: input.expenseId, organizationId: ctx.organization.id },
  });
  if (!expense) throw notFound("هزینه یافت نشد.");
  await scopedProject(ctx, expense.projectId);
  if (expense.status !== "PENDING") throw validationError("این هزینه قبلاً بررسی شده است.");

  const updated = await db.expense.update({
    where: { id: expense.id },
    data: { status: input.decision },
  });
  if (input.decision === "APPROVED") {
    await recordActivity({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      type: ACTIVITY.EXPENSE_APPROVED,
      projectId: expense.projectId,
      data: { title: expense.title, amount: toNumber(expense.amount) },
    });
    if (expense.createdById !== ctx.user.id) {
      await notify({
        organizationId: ctx.organization.id,
        userIds: [expense.createdById],
        actorId: ctx.user.id,
        type: "SYSTEM",
        title: `هزینه «${expense.title}» تأیید شد`,
        href: `/projects/${expense.projectId}/finance`,
      });
    }
  }
  return updated;
}

export async function listBudgetCategories(ctx: OrgContext, projectId: string) {
  await scopedProject(ctx, projectId);
  const categories = await db.budgetCategory.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { expenses: true } } },
  });
  const spent = await db.expense.groupBy({
    by: ["categoryId"],
    where: { projectId, status: { in: ["APPROVED", "PENDING"] } },
    _sum: { amount: true },
  });
  return categories.map((category) => ({
    ...category,
    planned: toNumber(category.plannedAmount),
    spent: toNumber(spent.find((s) => s.categoryId === category.id)?._sum.amount),
  }));
}

export async function createBudgetCategory(ctx: OrgContext, input: z.infer<typeof budgetCategorySchema>) {
  if (!can(ctx, "finance.manage")) throw forbidden("اجازه تعریف بودجه را ندارید.");
  await scopedProject(ctx, input.projectId);
  return db.budgetCategory.create({
    data: { projectId: input.projectId, name: input.name, plannedAmount: input.plannedAmount },
  });
}

export async function deleteBudgetCategory(ctx: OrgContext, categoryId: string) {
  if (!can(ctx, "finance.manage")) throw forbidden("اجازه حذف بودجه را ندارید.");
  const category = await db.budgetCategory.findUnique({ where: { id: categoryId } });
  if (!category) throw notFound("دسته بودجه یافت نشد.");
  await scopedProject(ctx, category.projectId);
  await db.budgetCategory.delete({ where: { id: category.id } });
}

/* ------------------------------------------------------------------ */
/* Project finance                                                     */
/* ------------------------------------------------------------------ */

export async function getProjectFinance(ctx: OrgContext, projectId: string) {
  if (!can(ctx, "finance.view")) throw forbidden("دسترسی به مالی برای شما فعال نیست.");
  const project = await scopedProject(ctx, projectId);
  const settings = readSettings(ctx.organization.settings);

  const [expenses, timeAgg, categories, monthly] = await Promise.all([
    db.expense.findMany({
      where: { projectId: project.id },
      orderBy: { date: "desc" },
      include: {
        category: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true, avatarColor: true } },
      },
    }),
    db.timeEntry.aggregate({ where: { projectId: project.id }, _sum: { minutes: true } }),
    listBudgetCategories(ctx, project.id),
    db.expense.groupBy({
      by: ["status"],
      where: { projectId: project.id },
      _sum: { amount: true },
    }),
  ]);

  const laborMinutes = timeAgg._sum.minutes ?? 0;
  const approvedExpenses = toNumber(monthly.find((m) => m.status === "APPROVED")?._sum.amount);
  const pendingExpenses = toNumber(monthly.find((m) => m.status === "PENDING")?._sum.amount);
  const contractValue = toNumber(project.contractValue);
  const plannedCost = toNumber(project.plannedCost);
  const profitability = computeProfitability({
    contractValue,
    plannedCost,
    laborMinutes,
    hourlyCostRate: settings.laborHourlyRate,
    expenses: approvedExpenses,
  });

  const doneAgg = await db.task.count({
    where: { projectId: project.id, status: { category: "DONE" }, archivedAt: null },
  });
  const totalAgg = await db.task.count({ where: { projectId: project.id, archivedAt: null } });
  const progress = totalAgg > 0 ? Math.round((doneAgg / totalAgg) * 100) : 0;
  const projectedCost = projectAtCompletion(profitability.actualCost, progress);

  return {
    project,
    settings,
    laborMinutes,
    laborCost: profitability.laborCost,
    profitability,
    projectedCost,
    projectedMargin:
      contractValue > 0 ? Math.round(((contractValue - projectedCost) / contractValue) * 1000) / 10 : null,
    expenses,
    categories,
    pendingExpenses,
    progress,
  };
}

export async function getFinanceOverview(ctx: OrgContext) {
  if (!can(ctx, "finance.view")) throw forbidden("دسترسی به مالی برای شما فعال نیست.");
  const settings = readSettings(ctx.organization.settings);

  const projects = await db.project.findMany({
    where: { organizationId: ctx.organization.id, status: { notIn: ["ARCHIVED"] } },
    select: {
      id: true,
      name: true,
      key: true,
      color: true,
      status: true,
      contractValue: true,
      plannedCost: true,
      currency: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const [timeGroups, expenseGroups, pendingExpenses] = await Promise.all([
    db.timeEntry.groupBy({ by: ["projectId"], where: { organizationId: ctx.organization.id }, _sum: { minutes: true } }),
    db.expense.groupBy({
      by: ["projectId", "status"],
      where: { organizationId: ctx.organization.id },
      _sum: { amount: true },
    }),
    db.expense.aggregate({
      where: { organizationId: ctx.organization.id, status: "PENDING" },
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ]);

  const rows = projects.map((project) => {
    const minutes = timeGroups.find((t) => t.projectId === project.id)?._sum.minutes ?? 0;
    const approved = toNumber(
      expenseGroups.find((e) => e.projectId === project.id && e.status === "APPROVED")?._sum.amount,
    );
    const profitability = computeProfitability({
      contractValue: toNumber(project.contractValue),
      plannedCost: toNumber(project.plannedCost),
      laborMinutes: minutes,
      hourlyCostRate: settings.laborHourlyRate,
      expenses: approved,
    });
    return { project, minutes, profitability };
  });

  const totals = rows.reduce(
    (acc, row) => ({
      revenue: acc.revenue + row.profitability.revenue,
      cost: acc.cost + row.profitability.actualCost,
      profit: acc.profit + row.profitability.profit,
      labor: acc.labor + row.profitability.laborCost,
      external: acc.external + row.profitability.externalCost,
    }),
    { revenue: 0, cost: 0, profit: 0, labor: 0, external: 0 },
  );

  return {
    rows,
    totals: {
      ...totals,
      marginPercent: totals.revenue > 0 ? (totals.profit / totals.revenue) * 100 : null,
    },
    pendingExpenses: {
      count: pendingExpenses._count._all,
      amount: toNumber(pendingExpenses._sum.amount),
    },
    settings,
  };
}
