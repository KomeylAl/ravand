import type { ProjectHealth, ProjectStatus } from "@prisma/client";
import { clamp } from "@/lib/format";
import { faNum } from "@/lib/jalali";

export type HealthSeverity = "info" | "warning" | "danger";

export type HealthSignal = {
  id: string;
  severity: HealthSeverity;
  title: string;
  detail: string;
  metric?: number;
  weight: number;
};

export type HealthInput = {
  status: ProjectStatus;
  dueDate: Date | null;
  progress: number;
  now?: Date;
  counts: {
    total: number;
    open: number;
    done: number;
    overdue: number;
    blocked: number;
  };
  milestones: { name: string; dueDate: Date | null; status: string; progress: number }[];
  pendingApprovals: number;
  oldestPendingApprovalDays: number;
  budget: {
    contractValue: number | null;
    plannedCost: number | null;
    costIncurred: number | null;
  };
  capacity: {
    overloadedMembers: number;
    highestUtilization: number;
  };
};

export type HealthResult = {
  health: ProjectHealth;
  score: number;
  signals: HealthSignal[];
};

const DAY = 86_400_000;

export function daysUntil(date: Date | null, now: Date): number | null {
  if (!date) return null;
  return Math.ceil((date.getTime() - now.getTime()) / DAY);
}

/**
 * Deterministic, explainable project health. AI never overrides this:
 * every score is derived from explicit signals that are shown to the user.
 */
export function evaluateProjectHealth(input: HealthInput): HealthResult {
  const now = input.now ?? new Date();
  const signals: HealthSignal[] = [];

  if (input.status === "COMPLETED" || input.status === "ARCHIVED") {
    return { health: "UNKNOWN", score: 0, signals: [] };
  }

  const { counts } = input;

  if (counts.overdue > 0) {
    const ratio = counts.total > 0 ? counts.overdue / counts.total : 0;
    signals.push({
      id: "overdue-tasks",
      severity: counts.overdue >= 5 || ratio > 0.25 ? "danger" : "warning",
      title: `${faNum(counts.overdue)} تسک معوق`,
      detail: "تسک‌هایی که مهلت آن‌ها گذشته و هنوز کامل نشده‌اند، مستقیماً تحویل پروژه را به تأخیر می‌اندازند.",
      metric: counts.overdue,
      weight: Math.min(9, counts.overdue * 2),
    });
  }

  if (counts.blocked > 0) {
    signals.push({
      id: "blocked-tasks",
      severity: counts.blocked >= 3 ? "danger" : "warning",
      title: `${faNum(counts.blocked)} تسک مسدود`,
      detail: "تسک‌های مسدود یا وابسته به کار ناتمام، جریان کار تیم را متوقف می‌کنند.",
      metric: counts.blocked,
      weight: Math.min(9, counts.blocked * 3),
    });
  }

  const delayedMilestones = input.milestones.filter(
    (m) => m.status !== "COMPLETED" && m.dueDate && m.dueDate.getTime() < now.getTime(),
  );
  if (delayedMilestones.length > 0) {
    signals.push({
      id: "late-milestones",
      severity: delayedMilestones.length > 1 ? "danger" : "warning",
      title: `${faNum(delayedMilestones.length)} مرحله از برنامه عقب است`,
      detail: `عقب‌افتاده‌ترین مرحله: «${delayedMilestones[0].name}»`,
      metric: delayedMilestones.length,
      weight: Math.min(8, delayedMilestones.length * 4),
    });
  }

  const dueIn = daysUntil(input.dueDate, now);
  if (dueIn !== null) {
    if (dueIn < 0) {
      signals.push({
        id: "past-deadline",
        severity: "danger",
        title: "مهلت پروژه گذشته است",
        detail: `پروژه ${faNum(Math.abs(dueIn))} روز از مهلت خود عبور کرده و ${faNum(input.progress)}٪ پیشرفت دارد.`,
        metric: dueIn,
        weight: 8,
      });
    } else if (dueIn <= 7 && input.progress < 80) {
      signals.push({
        id: "deadline-proximity",
        severity: "warning",
        title: "مهلت پروژه نزدیک است",
        detail: `تنها ${faNum(dueIn)} روز تا مهلت باقی است در حالی که پیشرفت ${faNum(input.progress)}٪ است.`,
        metric: dueIn,
        weight: 4,
      });
    }
  }

  const { contractValue, plannedCost, costIncurred } = input.budget;
  if (contractValue && costIncurred && costIncurred > contractValue) {
    signals.push({
      id: "budget-overrun",
      severity: "danger",
      title: "هزینه از درآمد پروژه بیشتر شده است",
      detail: "هزینه ثبت‌شده از ارزش قرارداد عبور کرده است؛ حاشیه سود در خطر است.",
      weight: 6,
    });
  } else if (contractValue && costIncurred && contractValue > 0 && costIncurred / contractValue > 0.85) {
    signals.push({
      id: "budget-burn",
      severity: "warning",
      title: "مصرف بودجه سریع است",
      detail: `${faNum((costIncurred / contractValue) * 100)}٪ ارزش قرارداد مصرف شده است.`,
      weight: 3,
    });
  } else if (plannedCost && costIncurred && plannedCost > 0 && costIncurred > plannedCost) {
    signals.push({
      id: "planned-cost-overrun",
      severity: "warning",
      title: "هزینه از بودجه برنامه‌ریزی‌شده فراتر رفته",
      detail: "هزینه واقعی از سقف بودجه برنامه‌ریزی‌شده بیشتر است.",
      weight: 3,
    });
  }

  if (input.pendingApprovals > 0 && input.oldestPendingApprovalDays >= 3) {
    signals.push({
      id: "pending-approvals",
      severity: input.oldestPendingApprovalDays >= 7 ? "danger" : "warning",
      title: `${faNum(input.pendingApprovals)} تأیید در انتظار`,
      detail: `قدیمی‌ترین درخواست تأیید ${faNum(input.oldestPendingApprovalDays)} روز در انتظار مانده است.`,
      metric: input.pendingApprovals,
      weight: Math.min(6, input.pendingApprovals * 2),
    });
  }

  if (input.capacity.overloadedMembers > 0) {
    signals.push({
      id: "capacity-overload",
      severity: input.capacity.highestUtilization > 130 ? "danger" : "warning",
      title: `${faNum(input.capacity.overloadedMembers)} نفر بیش از ظرفیت`,
      detail: `بالاترین ظرفیت برنامه‌ریزی‌شده ${faNum(input.capacity.highestUtilization)}٪ است؛ ریسک تأخیر افزایش می‌یابد.`,
      metric: input.capacity.overloadedMembers,
      weight: 3,
    });
  }

  const score = signals.reduce((sum, s) => sum + s.weight, 0);
  const health: ProjectHealth = score >= 10 ? "CRITICAL" : score >= 4 ? "AT_RISK" : "HEALTHY";

  signals.sort((a, b) => b.weight - a.weight);
  return { health, score: clamp(score, 0, 30), signals };
}

export function projectProgressFromTasks(done: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((done / total) * 100);
}
