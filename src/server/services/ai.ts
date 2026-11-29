import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { externalServiceError, forbidden, notFound, rateLimited, validationError } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { toNumber } from "@/lib/format";
import { getAdapter, aiStatus } from "@/lib/ai/provider";
import { AiProviderError } from "@/lib/ai/types";
import { PROMPTS, aiDraftPlanSchema, type AiDraftPlan } from "@/lib/ai/prompts";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { readSettings } from "@/server/services/organizations";
import { scopedProject } from "@/server/services/guards";
import { ACTIVITY, recordActivity } from "@/server/services/activity";
import { computeWorkload } from "@/modules/workload/capacity";

export type ProjectContext = Awaited<ReturnType<typeof buildProjectContext>>;

export async function buildProjectContext(ctx: OrgContext, projectId: string) {
  const project = await scopedProject(ctx, projectId);
  const projectMemberIds = await db.projectMember.findMany({
    where: { projectId: project.id },
    select: { userId: true },
  });
  const [tasks, milestones, approvals, timeAgg, expenseAgg, members] = await Promise.all([
    db.task.findMany({
      where: { projectId: project.id, archivedAt: null },
      select: {
        id: true,
        title: true,
        dueDate: true,
        updatedAt: true,
        estimateMinutes: true,
        assigneeId: true,
        status: { select: { name: true, category: true } },
        milestone: { select: { name: true } },
      },
    }),
    db.milestone.findMany({
      where: { projectId: project.id },
      select: { name: true, status: true, dueDate: true },
      orderBy: { sortOrder: "asc" },
    }),
    db.approval.findMany({
      where: { projectId: project.id, status: "PENDING" },
      select: { title: true, createdAt: true },
    }),
    db.timeEntry.aggregate({ where: { projectId: project.id }, _sum: { minutes: true } }),
    db.expense.aggregate({ where: { projectId: project.id, status: "APPROVED" }, _sum: { amount: true } }),
    db.membership.findMany({
      where: {
        organizationId: ctx.organization.id,
        status: "ACTIVE",
        role: { notIn: ["CLIENT", "GUEST"] },
        userId: { in: projectMemberIds.map((m) => m.userId) },
      },
      include: { user: { select: { id: true, name: true } } },
    }),
  ]);

  const now = new Date();
  const done = tasks.filter((t) => t.status.category === "DONE");
  const open = tasks.filter((t) => t.status.category !== "DONE");
  const overdue = open.filter((t) => t.dueDate && t.dueDate < now);
  const blocked = open.filter((t) => t.status.category === "BLOCKED");
  const stale = open.filter((t) => now.getTime() - t.updatedAt.getTime() > 14 * 86_400_000);
  const settings = readSettings(ctx.organization.settings);
  const contractValue = toNumber(project.contractValue);
  const plannedCost = toNumber(project.plannedCost);
  const laborCost = Math.round(((timeAgg._sum.minutes ?? 0) / 60) * settings.laborHourlyRate);
  const expenses = toNumber(expenseAgg._sum.amount);

  const workload = computeWorkload({
    members: members.map((m) => ({
      id: m.userId,
      name: m.user.name,
      capacityHoursPerWeek: m.capacityHoursPerWeek,
    })),
    tasks: open
      .filter((t) => t.assigneeId && t.estimateMinutes > 0)
      .map((t) => ({
        id: t.id,
        title: t.title,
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

  return {
    project: {
      id: project.id,
      name: project.name,
      key: project.key,
      status: project.status,
      health: project.health,
      dueDate: project.dueDate,
      startDate: project.startDate,
      currency: project.currency,
      progress: tasks.length > 0 ? Math.round((done.length / tasks.length) * 100) : 0,
    },
    counts: { total: tasks.length, done: done.length, open: open.length, overdue: overdue.length, blocked: blocked.length },
    overdueTasks: overdue.slice(0, 8).map((t) => ({ title: t.title, status: t.status.name, dueDate: t.dueDate })),
    blockedTasks: blocked.slice(0, 5).map((t) => ({ title: t.title, status: t.status.name })),
    staleTasks: stale.slice(0, 5).map((t) => ({ title: t.title, days: Math.floor((now.getTime() - t.updatedAt.getTime()) / 86_400_000) })),
    milestones: milestones.map((m) => ({
      name: m.name,
      status: m.status,
      dueDate: m.dueDate,
      late: Boolean(m.dueDate && m.dueDate < now && m.status !== "COMPLETED"),
    })),
    approvals: {
      pending: approvals.length,
      oldestDays: approvals.reduce(
        (max, a) => Math.max(max, Math.floor((now.getTime() - a.createdAt.getTime()) / 86_400_000)),
        0,
      ),
    },
    budget: {
      contractValue,
      plannedCost,
      laborCost,
      expenses,
      actualCost: laborCost + expenses,
      marginPercent: contractValue > 0 ? Math.round(((contractValue - laborCost - expenses) / contractValue) * 1000) / 10 : null,
    },
    capacity: {
      highestUtilization: Math.round(workload.members.reduce((max, m) => Math.max(max, m.utilization), 0)),
      overloaded: workload.members
        .filter((m) => m.utilization > 95)
        .map((m) => ({ name: m.member.name, utilization: Math.round(m.utilization) })),
      members: workload.members.length,
    },
  };
}

function contextToText(context: ProjectContext): string {
  const c = context;
  const lines = [
    `پروژه: ${c.project.name} (${c.project.key}) | وضعیت: ${c.project.status} | سلامت: ${c.project.health}`,
    `پیشرفت: ${c.project.progress}٪ | مهلت: ${c.project.dueDate?.toISOString().slice(0, 10) ?? "تعیین‌نشده"}`,
    `تسک‌ها: ${c.counts.total} کل، ${c.counts.done} انجام‌شده، ${c.counts.overdue} معوق، ${c.counts.blocked} مسدود`,
    c.overdueTasks.length
      ? `تسک‌های معوق: ${c.overdueTasks.map((t) => `${t.title} (${t.dueDate?.toISOString().slice(0, 10)})`).join("؛ ")}`
      : "تسک معوق: ندارد",
    c.milestones.length
      ? `مراحل: ${c.milestones.map((m) => `${m.name} [${m.status}${m.late ? "، عقب‌افتاده" : ""}]`).join("؛ ")}`
      : "مراحل: تعریف نشده",
    `تأییدهای در انتظار: ${c.approvals.pending} (قدیمی‌ترین ${c.approvals.oldestDays} روز)`,
    `بودجه: قرارداد ${c.budget.contractValue}، هزینه واقعی ${c.budget.actualCost}، حاشیه سود ${c.budget.marginPercent ?? "نامشخص"}٪`,
    `ظرفیت: بالاترین مصرف ${c.capacity.highestUtilization}٪؛ بیش از ظرفیت: ${
      c.capacity.overloaded.length ? c.capacity.overloaded.map((m) => `${m.name} ${m.utilization}٪`).join("، ") : "ندارد"
    }`,
  ];
  return lines.join("\n");
}

/* ------------------------------------------------------------------ */
/* Conversations                                                       */
/* ------------------------------------------------------------------ */

export async function listConversations(ctx: OrgContext) {
  return db.aiConversation.findMany({
    where: { organizationId: ctx.organization.id, userId: ctx.user.id },
    orderBy: { updatedAt: "desc" },
    take: 30,
    include: {
      project: { select: { id: true, name: true, color: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, select: { content: true, createdAt: true } },
    },
  });
}

export async function getConversation(ctx: OrgContext, conversationId: string) {
  const conversation = await db.aiConversation.findFirst({
    where: { id: conversationId, organizationId: ctx.organization.id, userId: ctx.user.id },
    include: {
      project: { select: { id: true, name: true, color: true } },
      messages: { orderBy: { createdAt: "asc" }, take: 100 },
    },
  });
  if (!conversation) throw notFound("گفتگو یافت نشد.");
  return conversation;
}

export async function deleteConversation(ctx: OrgContext, conversationId: string) {
  await db.aiConversation.deleteMany({
    where: { id: conversationId, organizationId: ctx.organization.id, userId: ctx.user.id },
  });
}

/* ------------------------------------------------------------------ */
/* Assistant                                                           */
/* ------------------------------------------------------------------ */

export type AskInput = { conversationId?: string | null; projectId?: string | null; message: string };

export type AssistantAnswer = {
  conversationId: string;
  answer: string;
  mode: "ai" | "rule-based";
  provider: string | null;
  notice: string | null;
};

function ruleBasedAnswer(question: string, context: ProjectContext | null, orgSummary: string): string {
  if (!context) {
    const q = question.toLowerCase();
    if (/ریسک|خطر|هشدار/.test(q)) {
      return `بر پایه پرتفوی فعلی:\n${orgSummary}\n\nپیشنهاد: پروژه‌های بحرانی و در معرض خطر را باز کنید و سیگنال‌های سلامت را بررسی کنید.`;
    }
    return `سرویس هوش مصنوعی متصل نیست؛ به همین دلیل پاسخ بر پایه تحلیل قاعد‌محور داده‌های سازمان است:\n${orgSummary}\n\nبرای پاسخ تحلیلی دقیق‌تر، یک پروژه انتخاب کنید.`;
  }

  const c = context;
  const q = question.toLowerCase();
  const parts: string[] = [];

  if (/ریسک|خطر|هشدار|مشکل/.test(q) || parts.length === 0) {
    if (c.counts.overdue > 0) parts.push(`${c.counts.overdue} تسک از مهلت گذشته است؛ اولویت اول رفع موانع همین تسک‌هاست.`);
    if (c.blockedTasks.length > 0) parts.push(`${c.blockedTasks.length} تسک مسدود جریان کار را متوقف کرده: ${c.blockedTasks.map((t) => t.title).join("، ")}.`);
    const late = c.milestones.filter((m) => m.late);
    if (late.length > 0) parts.push(`${late.length} مرحله عقب‌افتاده است: ${late.map((m) => m.name).join("، ")}.`);
    if (c.capacity.overloaded.length > 0) {
      parts.push(`ظرفیت ${c.capacity.overloaded.map((m) => `${m.name} (${m.utilization}٪)`).join("، ")} اشباع است؛ واگذاری‌ها را بازتوزیع کنید.`);
    }
  }

  if (/زمان|مهلت|تاریخ|ددلاین/.test(q)) {
    parts.push(
      c.project.dueDate
        ? `مهلت پروژه ${c.project.dueDate.toISOString().slice(0, 10)} است و پیشرفت فعلی ${c.project.progress}٪ است.`
        : "برای این پروژه مهلت ثبت نشده است؛ پیشنهاد می‌شود تاریخ پایان تعیین شود.",
    );
    const upcoming = c.milestones.filter((m) => m.status !== "COMPLETED" && m.dueDate).slice(0, 3);
    if (upcoming.length) parts.push(`مراحل نزدیک: ${upcoming.map((m) => `${m.name} (${m.dueDate?.toISOString().slice(0, 10)})`).join("، ")}.`);
  }

  if (/بودجه|هزینه|سود|حاشیه/.test(q)) {
    parts.push(
      c.budget.contractValue > 0
        ? `هزینه واقعی ${c.budget.actualCost.toLocaleString("fa-IR")} در برابر قرارداد ${c.budget.contractValue.toLocaleString("fa-IR")} است؛ حاشیه فعلی ${c.budget.marginPercent}٪.`
        : "ارزش قرارداد ثبت نشده؛ برای تحلیل سودآوری ابتدا مبلغ قرارداد را تکمیل کنید.",
    );
    if (c.approvals.pending > 0) parts.push(`${c.approvals.pending} هزینه/درخواست در انتظار تأیید است و می‌تواند تصویر مالی را تغییر دهد.`);
  }

  if (/تیم|ظرفیت|کارکنان|نفر/.test(q)) {
    parts.push(
      c.capacity.overloaded.length
        ? `اعضای بیش از ظرفیت: ${c.capacity.overloaded.map((m) => `${m.name} ${m.utilization}٪`).join("، ")}.`
        : `بالاترین مصرف ظرفیت ${c.capacity.highestUtilization}٪ است و عضو اشباعی دیده نمی‌شود.`,
    );
    if (c.staleTasks.length) parts.push(`${c.staleTasks.length} تسک بیش از ۱۴ روز بدون به‌روزرسانی مانده‌اند.`);
  }

  if (parts.length === 0) {
    parts.push(
      `پروژه ${c.project.name} با پیشرفت ${c.project.progress}٪، ${c.counts.open} تسک باز و سلامت «${c.project.health}» در جریان است.`,
    );
    if (c.overdueTasks.length) parts.push(`${c.counts.overdue} تسک معوق نیاز به توجه فوری دارد.`);
  }

  return `تحلیل قاعد‌محور (سرویس هوش مصنوعی متصل نیست):\n${parts.map((p) => `• ${p}`).join("\n")}`;
}

async function logUsage(
  ctx: OrgContext,
  input: {
    provider: string;
    model: string;
    feature: string;
    latencyMs?: number;
    promptTokens?: number;
    completionTokens?: number;
    success: boolean;
    errorCode?: string;
  },
) {
  try {
    await db.aiUsageLog.create({
      data: {
        organizationId: ctx.organization.id,
        userId: ctx.user.id,
        provider: input.provider,
        model: input.model,
        feature: input.feature,
        latencyMs: input.latencyMs ?? 0,
        promptTokens: input.promptTokens ?? 0,
        completionTokens: input.completionTokens ?? 0,
        success: input.success,
        errorCode: input.errorCode,
      },
    });
  } catch {
    // usage logging must never break the user-facing operation
  }
}

async function organizationSummary(ctx: OrgContext): Promise<string> {
  const projects = await db.project.findMany({
    where: { organizationId: ctx.organization.id, status: { notIn: ["ARCHIVED", "COMPLETED"] } },
    select: { name: true, health: true, dueDate: true },
  });
  const health = { HEALTHY: 0, AT_RISK: 0, CRITICAL: 0, UNKNOWN: 0 };
  for (const p of projects) health[p.health] += 1;
  return `${projects.length} پروژه فعال: ${health.HEALTHY} سالم، ${health.AT_RISK} در معرض خطر، ${health.CRITICAL} بحرانی.`;
}

export async function askAssistant(ctx: OrgContext, input: AskInput): Promise<AssistantAnswer> {
  if (!can(ctx, "ai.use")) throw forbidden("دسترسی به دستیار هوشمند برای شما فعال نیست.");
  if (!readSettings(ctx.organization.settings).ai) throw forbidden("هوش مصنوعی در تنظیمات سازمان غیرفعال است.");
  const limit = await rateLimit(`ai:ask:${ctx.user.id}`, 30, 60 * 60 * 1000);
  if (!limit.allowed) throw rateLimited("تعداد درخواست‌های هوش مصنوعی زیاد است. کمی بعد تلاش کنید.");

  const context = input.projectId ? await buildProjectContext(ctx, input.projectId) : null;
  const orgSummary = context ? "" : await organizationSummary(ctx);

  let conversation = input.conversationId
    ? await db.aiConversation.findFirst({
        where: { id: input.conversationId, organizationId: ctx.organization.id, userId: ctx.user.id },
      })
    : null;
  if (input.conversationId && !conversation) throw notFound("گفتگو یافت نشد.");

  if (!conversation) {
    conversation = await db.aiConversation.create({
      data: {
        organizationId: ctx.organization.id,
        userId: ctx.user.id,
        projectId: input.projectId ?? null,
        title: input.message.slice(0, 60),
      },
    });
  }

  await db.aiMessage.create({
    data: {
      conversationId: conversation.id,
      userId: ctx.user.id,
      role: "USER",
      content: input.message,
    },
  });

  const status = aiStatus();
  if (status.configured) {
    try {
      const adapter = getAdapter();
      const history = await db.aiMessage.findMany({
        where: { conversationId: conversation.id, role: { in: ["USER", "ASSISTANT"] } },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      const result = await adapter.complete({
        messages: [
          { role: "system", content: PROMPTS.assistant.system },
          {
            role: "system",
            content: `داده‌های زمینه (منبع مجاز و وابسته به همین سازمان):\n${
              context ? contextToText(context) : orgSummary
            }`,
          },
          ...history
            .reverse()
            .slice(0, -1)
            .map((m) => ({ role: m.role === "USER" ? ("user" as const) : ("assistant" as const), content: m.content })),
          { role: "user", content: input.message },
        ],
        maxTokens: 800,
        temperature: 0.3,
      });

      const answer = result.content;
      if (!answer) throw new AiProviderError("پاسخ خالی دریافت شد.", "AI_EMPTY_RESPONSE");

      await db.aiMessage.create({
        data: {
          conversationId: conversation.id,
          role: "ASSISTANT",
          content: answer,
          metadata: {
            mode: "ai",
            provider: result.provider,
            model: result.model,
            promptId: PROMPTS.assistant.id,
            groundedProjectId: input.projectId ?? null,
            usage: result.usage,
          } as Prisma.InputJsonValue,
        },
      });
      await logUsage(ctx, {
        provider: result.provider,
        model: result.model,
        feature: "assistant.ask",
        latencyMs: result.latencyMs,
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
        success: true,
      });

      await db.aiConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });
      return {
        conversationId: conversation.id,
        answer,
        mode: "ai",
        provider: result.provider,
        notice: null,
      };
    } catch (error) {
      const code = error instanceof AiProviderError ? error.code : "AI_UNKNOWN";
      await logUsage(ctx, {
        provider: config0(status.provider),
        model: config0(status.model),
        feature: "assistant.ask",
        success: false,
        errorCode: code,
      });
      throw externalServiceError(
        "سرویس هوش مصنوعی در دسترس نیست و پاسخی تولید نشد. لطفاً بعداً تلاش کنید یا از تحلیل قاعد‌محور پروژه استفاده کنید.",
      );
    }
  }

  // Honest deterministic fallback: clearly labeled, computed only from this org's data.
  const answer = ruleBasedAnswer(input.message, context, orgSummary);
  await db.aiMessage.create({
    data: {
      conversationId: conversation.id,
      role: "ASSISTANT",
      content: answer,
      metadata: {
        mode: "rule-based",
        engine: "deterministic-v1",
        groundedProjectId: input.projectId ?? null,
      } as Prisma.InputJsonValue,
    },
  });
  await db.aiConversation.update({ where: { id: conversation.id }, data: { updatedAt: new Date() } });

  return {
    conversationId: conversation.id,
    answer,
    mode: "rule-based",
    provider: null,
    notice: "سرویس هوش مصنوعی متصل نیست؛ این پاسخ با قواعد داخلی و بر پایه داده‌های مجاز ساخته شده است.",
  };
}

const config0 = (value: string | null) => value ?? "internal";

/* ------------------------------------------------------------------ */
/* Insights                                                           */
/* ------------------------------------------------------------------ */

export type Insight = {
  id: string;
  severity: "critical" | "warning" | "info" | "positive";
  title: string;
  detail: string;
  action: string;
};

export async function generateProjectInsights(ctx: OrgContext, projectId: string) {
  if (!can(ctx, "ai.use")) throw forbidden("دسترسی به تحلیل هوشمند برای شما فعال نیست.");
  const limit = await rateLimit(`ai:insight:${ctx.user.id}`, 20, 60 * 60 * 1000);
  if (!limit.allowed) throw rateLimited("تعداد تحلیل‌ها زیاد است. کمی بعد تلاش کنید.");

  const context = await buildProjectContext(ctx, projectId);
  const insights: Insight[] = [];

  if (context.counts.overdue > 0) {
    insights.push({
      id: "overdue",
      severity: context.counts.overdue >= 5 ? "critical" : "warning",
      title: `${context.counts.overdue} تسک از مهلت گذشته`,
      detail: `مثال: ${context.overdueTasks.map((t) => t.title).slice(0, 3).join("، ") || "بدون جزئیات"}`,
      action: "تسک‌های معوق را در تخته کانبان بازبینی و مسئول/مهلت جدید تعیین کنید.",
    });
  }
  if (context.counts.blocked > 0) {
    insights.push({
      id: "blocked",
      severity: context.counts.blocked >= 3 ? "critical" : "warning",
      title: `${context.counts.blocked} تسک مسدود`,
      detail: context.blockedTasks.map((t) => t.title).join("، ") || "تسک مسدود مشخصی یافت نشد.",
      action: "وابستگی‌ها را بررسی و مانع اصلی را در همین هفته رفع کنید.",
    });
  }
  const lateMilestones = context.milestones.filter((m) => m.late);
  if (lateMilestones.length > 0) {
    insights.push({
      id: "milestones",
      severity: "warning",
      title: `${lateMilestones.length} مرحله عقب‌افتاده`,
      detail: lateMilestones.map((m) => m.name).join("، "),
      action: "تاریخ مراحل را واقعی‌سازی یا دامنه کار را با مشتری بازتنظیم کنید.",
    });
  }
  if (context.capacity.overloaded.length > 0) {
    insights.push({
      id: "capacity",
      severity: context.capacity.highestUtilization > 130 ? "critical" : "warning",
      title: "ظرفیت تیم اشباع شده",
      detail: context.capacity.overloaded.map((m) => `${m.name}: ${m.utilization}٪`).join("، "),
      action: "واگذاری تسک‌ها را متعادل کنید یا مهلت‌های غیربحرانی را جابه‌جا کنید.",
    });
  }
  if (context.budget.marginPercent !== null && context.budget.marginPercent < 0) {
    insights.push({
      id: "budget",
      severity: "critical",
      title: "حاشیه سود منفی",
      detail: `هزینه واقعی از قرارداد عبور کرده است؛ حاشیه ${context.budget.marginPercent}٪.`,
      action: "هزینه‌های غیرضروری را متوقف و دامنه تحویل را بازبینی کنید.",
    });
  } else if (
    context.budget.contractValue > 0 &&
    context.budget.actualCost / context.budget.contractValue > 0.85
  ) {
    insights.push({
      id: "budget-burn",
      severity: "warning",
      title: "مصرف سریع بودجه",
      detail: `بیش از ۸۵٪ ارزش قرارداد مصرف شده، در حالی که پیشرفت ${context.project.progress}٪ است.`,
      action: "برآورد هزینه تا پایان را به‌روزرسانی و با مدیر پروژه هم‌فکر شوید.",
    });
  }
  if (context.approvals.pending > 0 && context.approvals.oldestDays >= 3) {
    insights.push({
      id: "approvals",
      severity: "info",
      title: `${context.approvals.pending} تأیید در انتظار`,
      detail: `قدیمی‌ترین درخواست ${context.approvals.oldestDays} روز در انتظار مانده است.`,
      action: "برای مشتری یادآوری بفرستید یا در جلسه بعدی موضوع را مطرح کنید.",
    });
  }
  if (context.staleTasks.length > 0) {
    insights.push({
      id: "stale",
      severity: "info",
      title: "تسک‌های بی‌حرکت",
      detail: context.staleTasks.map((t) => `${t.title} (${t.days} روز)`).join("، "),
      action: "وضعیت این تسک‌ها را بررسی کنید؛ ممکن است نیاز به تفکیک یا حذف داشته باشند.",
    });
  }
  if (insights.length === 0) {
    insights.push({
      id: "healthy",
      severity: "positive",
      title: "سیگنال منفی‌ای دیده نمی‌شود",
      detail: `پروژه با پیشرفت ${context.project.progress}٪ و ${context.counts.open} تسک باز در مسیر عادی است.`,
      action: "همین ریتم را حفظ کنید و مراحل بعدی را از قبل برنامه‌ریزی کنید.",
    });
  }

  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.AI_INSIGHT_GENERATED,
    projectId,
    data: { scope: context.project.name, count: insights.length },
  });

  return {
    insights,
    context,
    mode: "rule-based" as const,
    notice: "تحلیل بر پایه قواعد قطعی سلامت، ظرفیت و مالی ساخته شده است؛ اعداد مستقیماً از داده‌های پروژه می‌آیند.",
  };
}

/* ------------------------------------------------------------------ */
/* Draft plan                                                          */
/* ------------------------------------------------------------------ */

function heuristicEstimate(title: string): number {
  if (/طراحی|دیزاین|UI|UX/i.test(title)) return 16;
  if (/توسعه|پیاده|برنامه|API|بک‌اند|فرانت/i.test(title)) return 24;
  if (/تست|بازبینی|کنترل/i.test(title)) return 8;
  if (/محتوا|متن|کپی/i.test(title)) return 6;
  if (/جلسه|تحقیق|پژوهش|کشف/i.test(title)) return 4;
  return 8;
}

function ruleBasedPlan(requirements: string): AiDraftPlan {
  const chunks = requirements
    .split(/\n|•|؛|\.|;|\d+[.)-]/g)
    .map((line) => line.replace(/^[-*\s]+/, "").trim())
    .filter((line) => line.length >= 4 && line.length <= 200);
  const unique = Array.from(new Set(chunks)).slice(0, 10);
  const titles = unique.length >= 2 ? unique : ["تحلیل نیازمندی‌ها", "اجرای دامنه توافق‌شده", "تحویل و بازبینی"];
  return {
    summary: "برنامه پیشنهادی بر پایه متن نیازمندی‌ها و قواعد داخلی ساخته شد؛ پیش از تأیید بازبینی کنید.",
    milestones: [
      {
        name: "برنامه اجرایی پیشنهادی",
        description: "مرحله‌بندی اولیه بر اساس نیازمندی‌های ثبت‌شده",
        tasks: titles.map((title) => ({
          title: title.slice(0, 200),
          estimateHours: heuristicEstimate(title),
          priority: /فوری|اورژانس|بحرانی/.test(title) ? ("URGENT" as const) : ("MEDIUM" as const),
        })),
      },
    ],
  };
}

export async function draftPlan(ctx: OrgContext, projectId: string, requirements: string) {
  if (!can(ctx, "ai.use")) throw forbidden("دسترسی به دستیار هوشمند برای شما فعال نیست.");
  const limit = await rateLimit(`ai:plan:${ctx.user.id}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) throw rateLimited("تعداد درخواست برنامه‌ریزی زیاد است. کمی بعد تلاش کنید.");

  const project = await scopedProject(ctx, projectId);
  const status = aiStatus();

  if (status.configured) {
    try {
      const adapter = getAdapter();
      const result = await adapter.complete({
        messages: [
          { role: "system", content: PROMPTS.plan.system },
          {
            role: "user",
            content: `نام پروژه: ${project.name}\nتوضیحات پروژه: ${project.description ?? "ندارد"}\nنیازمندی‌ها:\n${requirements}`,
          },
        ],
        json: true,
        maxTokens: 1400,
        temperature: 0.4,
      });
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(result.content);
      } catch {
        throw new AiProviderError("خروجی JSON معتبر نبود.", "AI_INVALID_JSON");
      }
      const parsed = aiDraftPlanSchema.safeParse(parsedJson);
      if (!parsed.success) {
        throw new AiProviderError("ساختار برنامه پیشنهادی معتبر نبود.", "AI_INVALID_SCHEMA");
      }
      await logUsage(ctx, {
        provider: result.provider,
        model: result.model,
        feature: "plan.draft",
        latencyMs: result.latencyMs,
        promptTokens: result.usage.promptTokens,
        completionTokens: result.usage.completionTokens,
        success: true,
      });
      return { plan: parsed.data, mode: "ai" as const, notice: null as string | null, project };
    } catch (error) {
      const code = error instanceof AiProviderError ? error.code : "AI_UNKNOWN";
      await logUsage(ctx, {
        provider: status.provider ?? "internal",
        model: status.model ?? "unknown",
        feature: "plan.draft",
        success: false,
        errorCode: code,
      });
      return {
        plan: ruleBasedPlan(requirements),
        mode: "rule-based" as const,
        notice: "سرویس هوش مصنوعی پاسخی نداد؛ برنامه با قواعد داخلی ساخته شد. پیش از اعمال، آن را بازبینی کنید.",
        project,
      };
    }
  }

  return {
    plan: ruleBasedPlan(requirements),
    mode: "rule-based" as const,
    notice: "سرویس هوش مصنوعی متصل نیست؛ این برنامه با قواعد داخلی ساخته شده است. پیش از اعمال بازبینی کنید.",
    project,
  };
}

/** Applies a reviewed plan. Called only after explicit user confirmation in the UI. */
export async function applyDraftPlan(
  ctx: OrgContext,
  projectId: string,
  rawPlan: unknown,
  options: { createMilestones: boolean } = { createMilestones: true },
) {
  if (!can(ctx, "task.create")) throw forbidden("اجازه ساخت تسک را ندارید.");
  const parsed = aiDraftPlanSchema.safeParse(rawPlan);
  if (!parsed.success) throw validationError("برنامه پیشنهادی معتبر نیست.");
  const project = await scopedProject(ctx, projectId);

  const status = await db.taskStatus.findFirst({
    where: { projectId: project.id, category: { in: ["TODO", "BACKLOG"] } },
    orderBy: { sortOrder: "asc" },
  });
  const fallbackStatus = status ?? (await db.taskStatus.findFirst({ where: { projectId: project.id }, orderBy: { sortOrder: "asc" } }));
  if (!fallbackStatus) throw validationError("پروژه وضعیت تسک ندارد.");

  return db.$transaction(async (tx) => {
    let createdTasks = 0;
    let createdMilestones = 0;
    for (const planMilestone of parsed.data.milestones) {
      let milestoneId: string | null = null;
      if (options.createMilestones) {
        const milestone = await tx.milestone.create({
          data: {
            projectId: project.id,
            name: planMilestone.name,
            description: planMilestone.description,
            status: "PLANNED",
            ownerId: ctx.user.id,
          },
        });
        milestoneId = milestone.id;
        createdMilestones += 1;
      }
      for (const task of planMilestone.tasks) {
        await tx.task.create({
          data: {
            projectId: project.id,
            title: task.title,
            description: task.description ?? null,
            statusId: fallbackStatus.id,
            creatorId: ctx.user.id,
            priority: task.priority,
            estimateMinutes: Math.round(task.estimateHours * 60),
            milestoneId,
          },
        });
        createdTasks += 1;
      }
    }
    await tx.activity.create({
      data: {
        organizationId: ctx.organization.id,
        projectId: project.id,
        actorId: ctx.user.id,
        type: ACTIVITY.AI_INSIGHT_GENERATED,
        data: { scope: "plan applied", tasks: createdTasks, milestones: createdMilestones },
      },
    });
    return { createdTasks, createdMilestones };
  });
}

/* ------------------------------------------------------------------ */
/* Admin overview                                                      */
/* ------------------------------------------------------------------ */

export async function getAiOverview(ctx: OrgContext) {
  const [conversations, usage, recentInsights] = await Promise.all([
    listConversations(ctx),
    db.aiUsageLog.aggregate({
      where: {
        organizationId: ctx.organization.id,
        createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) },
      },
      _count: { _all: true },
      _sum: { promptTokens: true, completionTokens: true },
    }),
    db.activity.findMany({
      where: { organizationId: ctx.organization.id, type: ACTIVITY.AI_INSIGHT_GENERATED },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { project: { select: { id: true, name: true, color: true } }, actor: { select: { name: true } } },
    }),
  ]);

  const failed = await db.aiUsageLog.count({
    where: {
      organizationId: ctx.organization.id,
      success: false,
      createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) },
    },
  });

  return {
    status: aiStatus(),
    conversations,
    usage: {
      calls: usage._count._all,
      promptTokens: usage._sum.promptTokens ?? 0,
      completionTokens: usage._sum.completionTokens ?? 0,
      failed,
    },
    recentInsights,
  };
}
