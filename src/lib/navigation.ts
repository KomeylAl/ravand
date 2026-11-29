import type { Permission } from "@/lib/permissions";

export type NavItem = {
  label: string;
  href: string;
  icon: string;
  permission?: Permission;
  exact?: boolean;
  badge?: "inbox";
};

export type NavSection = { label: string; items: NavItem[] };

export const NAV_SECTIONS: NavSection[] = [
  {
    label: "فضای کاری",
    items: [
      { label: "داشبورد", href: "/dashboard", icon: "dashboard", exact: true },
      { label: "کارهای من", href: "/my-work", icon: "checklist", permission: "task.view" },
      { label: "صندوق ورودی", href: "/inbox", icon: "inbox", badge: "inbox" },
    ],
  },
  {
    label: "کار",
    items: [
      { label: "پروژه‌ها", href: "/projects", icon: "projects", permission: "project.view" },
      { label: "تقویم", href: "/calendar", icon: "calendar", permission: "task.view" },
      { label: "تیم‌ها", href: "/teams", icon: "teams", permission: "team.view" },
      { label: "مشتریان", href: "/clients", icon: "clients", permission: "client.view" },
      { label: "تأییدها", href: "/approvals", icon: "approvals", permission: "approval.view" },
      { label: "فایل‌ها", href: "/files", icon: "files", permission: "file.view" },
    ],
  },
  {
    label: "تحلیل",
    items: [
      { label: "گزارش‌ها", href: "/reports", icon: "reports", permission: "report.view" },
      { label: "حجم کار تیم", href: "/workload", icon: "workload", permission: "report.view" },
      { label: "دستیار هوشمند", href: "/ai", icon: "ai", permission: "ai.use" },
    ],
  },
  {
    label: "مدیریت",
    items: [
      { label: "تنظیمات", href: "/settings", icon: "settings", permission: "org.view" },
      { label: "گزارش رویدادها", href: "/settings/audit", icon: "audit", permission: "audit.view" },
    ],
  },
];
