import type { Role } from "@prisma/client";

export const PERMISSIONS = [
  "org.view",
  "org.update",
  "org.billing.manage",
  "member.view",
  "member.invite",
  "member.update",
  "member.remove",
  "role.manage",
  "team.view",
  "team.create",
  "team.update",
  "team.delete",
  "team.member.manage",
  "project.view",
  "project.create",
  "project.update",
  "project.delete",
  "project.archive",
  "task.view",
  "task.create",
  "task.update",
  "task.delete",
  "task.assign",
  "task.reorder",
  "comment.create",
  "comment.delete",
  "comment.moderate",
  "file.view",
  "file.upload",
  "file.delete",
  "client.view",
  "client.create",
  "client.update",
  "client.delete",
  "approval.view",
  "approval.request",
  "approval.respond",
  "finance.view",
  "finance.manage",
  "time.log",
  "time.manage",
  "report.view",
  "report.export",
  "ai.use",
  "activity.view",
  "audit.view",
  "integration.manage",
  "webhook.manage",
  "apikey.manage",
  "portal.view",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL: Permission[] = [...PERMISSIONS];

const MANAGER: Permission[] = [
  "org.view",
  "member.view",
  "team.view",
  "team.create",
  "team.update",
  "team.member.manage",
  "project.view",
  "project.create",
  "project.update",
  "project.archive",
  "task.view",
  "task.create",
  "task.update",
  "task.delete",
  "task.assign",
  "task.reorder",
  "comment.create",
  "comment.delete",
  "comment.moderate",
  "file.view",
  "file.upload",
  "file.delete",
  "client.view",
  "client.create",
  "client.update",
  "approval.view",
  "approval.request",
  "finance.view",
  "time.log",
  "time.manage",
  "report.view",
  "report.export",
  "ai.use",
  "activity.view",
];

const LEAD: Permission[] = [
  "org.view",
  "member.view",
  "team.view",
  "team.update",
  "team.member.manage",
  "project.view",
  "project.create",
  "project.update",
  "task.view",
  "task.create",
  "task.update",
  "task.delete",
  "task.assign",
  "task.reorder",
  "comment.create",
  "comment.delete",
  "file.view",
  "file.upload",
  "client.view",
  "approval.view",
  "approval.request",
  "finance.view",
  "time.log",
  "report.view",
  "ai.use",
  "activity.view",
];

const MEMBER: Permission[] = [
  "org.view",
  "member.view",
  "team.view",
  "project.view",
  "task.view",
  "task.create",
  "task.update",
  "comment.create",
  "comment.delete",
  "file.view",
  "file.upload",
  "client.view",
  "approval.view",
  "time.log",
  "report.view",
  "ai.use",
  "activity.view",
];

const CLIENT: Permission[] = [
  "portal.view",
  "project.view",
  "task.view",
  "comment.create",
  "file.view",
  "approval.view",
  "approval.respond",
];

const GUEST: Permission[] = [
  "team.view",
  "project.view",
  "task.view",
  "comment.create",
  "file.view",
  "activity.view",
];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  OWNER: ALL,
  ADMIN: ALL.filter((p) => p !== "org.billing.manage"),
  PROJECT_MANAGER: MANAGER,
  TEAM_LEAD: LEAD,
  MEMBER,
  CLIENT,
  GUEST,
};

export function roleHasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "مالک سازمان",
  ADMIN: "مدیر",
  PROJECT_MANAGER: "مدیر پروژه",
  TEAM_LEAD: "سرگروه",
  MEMBER: "عضو تیم",
  CLIENT: "مشتری",
  GUEST: "مهمان",
};

export const ASSIGNABLE_ROLES: Role[] = [
  "ADMIN",
  "PROJECT_MANAGER",
  "TEAM_LEAD",
  "MEMBER",
  "CLIENT",
  "GUEST",
];

export function isClientRole(role: Role): boolean {
  return role === "CLIENT";
}

export function isStaffRole(role: Role): boolean {
  return role !== "CLIENT";
}
