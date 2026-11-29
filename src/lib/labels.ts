import type {
  ApprovalStatus,
  ExpenseStatus,
  MembershipStatus,
  MilestoneStatus,
  NotificationType,
  Priority,
  ProjectHealth,
  ProjectStatus,
  Role,
  TaskStatusCategory,
} from "@prisma/client";

type Meta = { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger"; dot?: string };

export const PROJECT_STATUS_META: Record<ProjectStatus, Meta> = {
  PLANNING: { label: "برنامه‌ریزی", tone: "info" },
  ACTIVE: { label: "فعال", tone: "success" },
  ON_HOLD: { label: "متوقف", tone: "warning" },
  COMPLETED: { label: "تکمیل‌شده", tone: "neutral" },
  ARCHIVED: { label: "بایگانی‌شده", tone: "neutral" },
};

export const HEALTH_META: Record<ProjectHealth, Meta> = {
  HEALTHY: { label: "سالم", tone: "success" },
  AT_RISK: { label: "در معرض خطر", tone: "warning" },
  CRITICAL: { label: "بحرانی", tone: "danger" },
  UNKNOWN: { label: "نامشخص", tone: "neutral" },
};

export const PRIORITY_META: Record<Priority, Meta & { level: number }> = {
  LOW: { label: "کم", tone: "neutral", level: 1 },
  MEDIUM: { label: "متوسط", tone: "info", level: 2 },
  HIGH: { label: "زیاد", tone: "warning", level: 3 },
  URGENT: { label: "فوری", tone: "danger", level: 4 },
};

export const TASK_STATUS_META: Record<TaskStatusCategory, Meta> = {
  BACKLOG: { label: "صف انتظار", tone: "neutral" },
  TODO: { label: "برای انجام", tone: "info" },
  IN_PROGRESS: { label: "در حال انجام", tone: "info" },
  REVIEW: { label: "در بررسی", tone: "warning" },
  BLOCKED: { label: "مسدود", tone: "danger" },
  DONE: { label: "انجام‌شده", tone: "success" },
};

export const TASK_STATUS_COLORS: Record<TaskStatusCategory, string> = {
  BACKLOG: "#94a3b8",
  TODO: "#3b82f6",
  IN_PROGRESS: "#0ea5e9",
  REVIEW: "#f59e0b",
  BLOCKED: "#ef4444",
  DONE: "#10b981",
};

export const MILESTONE_STATUS_META: Record<MilestoneStatus, Meta> = {
  PLANNED: { label: "برنامه‌ریزی‌شده", tone: "neutral" },
  IN_PROGRESS: { label: "در جریان", tone: "info" },
  COMPLETED: { label: "تکمیل‌شده", tone: "success" },
  MISSED: { label: "از دست‌رفته", tone: "danger" },
};

export const APPROVAL_STATUS_META: Record<ApprovalStatus, Meta> = {
  PENDING: { label: "در انتظار تأیید", tone: "warning" },
  APPROVED: { label: "تأییدشده", tone: "success" },
  CHANGES_REQUESTED: { label: "نیازمند اصلاح", tone: "danger" },
  CANCELLED: { label: "لغوشده", tone: "neutral" },
};

export const EXPENSE_STATUS_META: Record<ExpenseStatus, Meta> = {
  PENDING: { label: "در انتظار تأیید", tone: "warning" },
  APPROVED: { label: "تأییدشده", tone: "success" },
  REJECTED: { label: "ردشده", tone: "danger" },
};

export const MEMBERSHIP_STATUS_META: Record<MembershipStatus, Meta> = {
  INVITED: { label: "دعوت‌شده", tone: "info" },
  ACTIVE: { label: "فعال", tone: "success" },
  SUSPENDED: { label: "معلق", tone: "warning" },
  REMOVED: { label: "حذف‌شده", tone: "neutral" },
};

export const ROLE_META: Record<Role, Meta> = {
  OWNER: { label: "مالک سازمان", tone: "info" },
  ADMIN: { label: "مدیر", tone: "info" },
  PROJECT_MANAGER: { label: "مدیر پروژه", tone: "success" },
  TEAM_LEAD: { label: "سرگروه", tone: "success" },
  MEMBER: { label: "عضو تیم", tone: "neutral" },
  CLIENT: { label: "مشتری", tone: "warning" },
  GUEST: { label: "مهمان", tone: "neutral" },
};

export const NOTIFICATION_TYPE_META: Record<NotificationType, { label: string; icon: string }> = {
  TASK_ASSIGNED: { label: "واگذاری تسک", icon: "check-square" },
  MENTION: { label: "منشن", icon: "at-sign" },
  COMMENT_REPLY: { label: "پاسخ به دیدگاه", icon: "message-circle" },
  TASK_DUE: { label: "سررسید تسک", icon: "clock" },
  TASK_OVERDUE: { label: "تسک معوق", icon: "alarm-clock" },
  APPROVAL_REQUEST: { label: "درخواست تأیید", icon: "badge-check" },
  APPROVAL_RESULT: { label: "نتیجه تأیید", icon: "badge-check" },
  PROJECT_RISK: { label: "ریسک پروژه", icon: "triangle-alert" },
  INVITATION: { label: "دعوت", icon: "mail" },
  SYSTEM: { label: "سیستم", icon: "bell" },
  MESSAGE: { label: "پیام", icon: "message-square" },
};

export const DAY_LABELS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
export const DAY_LABELS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

export const TEAM_TONES = [
  { bg: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200", dot: "#0d9488" },
  { bg: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200", dot: "#6366f1" },
  { bg: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200", dot: "#f59e0b" },
  { bg: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200", dot: "#f43f5e" },
  { bg: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200", dot: "#0ea5e9" },
  { bg: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200", dot: "#8b5cf6" },
];

export function toneClasses(tone: Meta["tone"]): string {
  switch (tone) {
    case "success":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900";
    case "warning":
      return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900";
    case "danger":
      return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900";
    case "info":
      return "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900";
    default:
      return "bg-stone-100 text-stone-600 border-stone-200 dark:bg-stone-800/60 dark:text-stone-300 dark:border-stone-700";
  }
}
