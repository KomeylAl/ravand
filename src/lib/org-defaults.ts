export const DEFAULT_TASK_STATUSES = [
  { name: "صف انتظار", category: "BACKLOG" as const, color: "#94a3b8" },
  { name: "برای انجام", category: "TODO" as const, color: "#3b82f6" },
  { name: "در حال انجام", category: "IN_PROGRESS" as const, color: "#0ea5e9" },
  { name: "در بررسی", category: "REVIEW" as const, color: "#f59e0b" },
  { name: "مسدود", category: "BLOCKED" as const, color: "#ef4444" },
  { name: "انجام‌شده", category: "DONE" as const, color: "#10b981" },
];

export const ORG_DEFAULT_SETTINGS = {
  ai: true,
  clientPortal: true,
  finance: true,
  timeTracking: true,
  gantt: true,
  integrations: false,
  laborHourlyRate: 350_000,
  riskThresholds: { overdueTasks: 3, utilization: 95, approvalAgeDays: 3 },
};

export type OrgSettings = typeof ORG_DEFAULT_SETTINGS;
