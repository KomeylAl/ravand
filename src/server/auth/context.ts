import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { Membership, Organization, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { forbidden } from "@/lib/errors";
import {
  roleHasPermission,
  isClientRole,
  type Permission,
} from "@/lib/permissions";
import { getSessionUser, getActiveOrgCookie, type SessionUser } from "./session";

export type OrgContext = {
  user: SessionUser;
  organization: Organization;
  membership: Membership;
  role: Role;
  isClient: boolean;
};

export type MembershipSummary = {
  organizationId: string;
  name: string;
  slug: string;
  role: Role;
  logoUrl: string | null;
  demo: boolean;
};

/** All active memberships of the current user (for org switcher). */
export const getMemberships = cache(async (): Promise<MembershipSummary[]> => {
  const user = await getSessionUser();
  if (!user) return [];
  const rows = await db.membership.findMany({
    where: { userId: user.id, status: "ACTIVE" },
    include: { organization: { select: { id: true, name: true, slug: true, logoUrl: true, demo: true } } },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((m) => ({
    organizationId: m.organizationId,
    name: m.organization.name,
    slug: m.organization.slug,
    role: m.role,
    logoUrl: m.organization.logoUrl,
    demo: m.organization.demo,
  }));
});

/** Resolves the organization context from session + validated membership. */
export const getOrgContext = cache(async (): Promise<OrgContext | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const cookieOrg = await getActiveOrgCookie();
  const memberships = await db.membership.findMany({
    where: { userId: user.id, status: "ACTIVE" },
    include: { organization: true },
    orderBy: { createdAt: "asc" },
  });
  if (memberships.length === 0) return null;
  const membership = memberships.find((m) => m.organizationId === cookieOrg) ?? memberships[0];
  return {
    user,
    organization: membership.organization,
    membership,
    role: membership.role,
    isClient: membership.role === "CLIENT",
  };
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireOrgContext(): Promise<OrgContext> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const ctx = await getOrgContext();
  if (!ctx) redirect("/onboarding");
  return ctx;
}

export function can(ctx: Pick<OrgContext, "role">, permission: Permission): boolean {
  return roleHasPermission(ctx.role, permission);
}

/** Throws for API/action usage. Page-level UI should use `can` to hide actions. */
export function ensure(ctx: Pick<OrgContext, "role">, permission: Permission): void {
  if (!roleHasPermission(ctx.role, permission)) throw forbidden();
}

/** Client users may only touch projects belonging to their client. */
export function assertClientProjectAccess(ctx: OrgContext, projectClientId: string | null) {
  if (!isClientRole(ctx.role)) return;
  if (!ctx.membership.clientId || ctx.membership.clientId !== projectClientId) {
    throw forbidden("شما به این پروژه دسترسی ندارید.");
  }
}

/**
 * Validates that a user id is an active member of the organization.
 * Used instead of trusting any client-supplied organization/user ids.
 */
export async function assertMemberOfOrg(organizationId: string, userId: string | null | undefined) {
  if (!userId) return null;
  const membership = await db.membership.findFirst({
    where: { organizationId, userId, status: "ACTIVE" },
  });
  if (!membership) return null;
  return membership;
}
