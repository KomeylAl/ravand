import { describe, expect, it } from "vitest";
import type { Role } from "@prisma/client";
import {
  PERMISSIONS,
  ROLE_PERMISSIONS,
  isClientRole,
  isStaffRole,
  roleHasPermission,
} from "./permissions";

const ALL_ROLES = Object.keys(ROLE_PERMISSIONS) as Role[];

describe("permission matrix", () => {
  it("grants every permission to the owner", () => {
    for (const permission of PERMISSIONS) {
      expect(roleHasPermission("OWNER", permission)).toBe(true);
    }
  });

  it("keeps billing management exclusive to the owner", () => {
    expect(roleHasPermission("OWNER", "org.billing.manage")).toBe(true);
    for (const role of ALL_ROLES.filter((r) => r !== "OWNER")) {
      expect(roleHasPermission(role, "org.billing.manage")).toBe(false);
    }
  });

  it("does not grant organization administration to regular members", () => {
    for (const permission of ["org.update", "member.invite", "member.remove", "role.manage", "audit.view"] as const) {
      expect(roleHasPermission("MEMBER", permission)).toBe(false);
      expect(roleHasPermission("TEAM_LEAD", permission)).toBe(false);
      expect(roleHasPermission("PROJECT_MANAGER", permission)).toBe(false);
    }
    expect(roleHasPermission("ADMIN", "org.update")).toBe(true);
    expect(roleHasPermission("ADMIN", "role.manage")).toBe(true);
  });

  it("limits clients to portal-safe permissions", () => {
    const client = ROLE_PERMISSIONS.CLIENT;
    expect(client).toContain("portal.view");
    expect(client).toContain("approval.respond");
    for (const forbiddenPermission of [
      "task.create",
      "task.update",
      "task.delete",
      "project.create",
      "project.update",
      "finance.view",
      "finance.manage",
      "time.log",
      "member.view",
      "member.invite",
      "audit.view",
      "ai.use",
      "approval.request",
      "integration.manage",
      "apikey.manage",
    ] as const) {
      expect(client).not.toContain(forbiddenPermission);
    }
  });

  it("never gives guests write access to work items", () => {
    expect(ROLE_PERMISSIONS.GUEST).not.toContain("task.create");
    expect(ROLE_PERMISSIONS.GUEST).not.toContain("task.update");
    expect(ROLE_PERMISSIONS.GUEST).not.toContain("file.upload");
    expect(roleHasPermission("GUEST", "project.view")).toBe(true);
  });

  it("only gives time logging and approvals to staff", () => {
    expect(roleHasPermission("MEMBER", "time.log")).toBe(true);
    expect(roleHasPermission("CLIENT", "time.log")).toBe(false);
    expect(roleHasPermission("CLIENT", "approval.request")).toBe(false);
    expect(roleHasPermission("PROJECT_MANAGER", "approval.request")).toBe(true);
  });

  it("classifies client and staff roles", () => {
    expect(isClientRole("CLIENT")).toBe(true);
    for (const role of ALL_ROLES.filter((r) => r !== "CLIENT")) {
      expect(isClientRole(role)).toBe(false);
      expect(isStaffRole(role)).toBe(true);
    }
    expect(isStaffRole("CLIENT")).toBe(false);
  });

  it("contains no duplicate permissions", () => {
    expect(new Set(PERMISSIONS).size).toBe(PERMISSIONS.length);
    for (const role of ALL_ROLES) {
      expect(new Set(ROLE_PERMISSIONS[role]).size).toBe(ROLE_PERMISSIONS[role].length);
    }
  });
});
