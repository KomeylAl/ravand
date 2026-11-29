import "server-only";
import { Prisma, type Role } from "@prisma/client";
import { db } from "@/lib/db";
import { conflict, forbidden, notFound, validationError } from "@/lib/errors";
import { slugify, randomToken } from "@/lib/utils";
import { sha256 } from "@/server/auth/password";
import type { OrgContext } from "@/server/auth/context";
import { setActiveOrgCookie } from "@/server/auth/session";
import { audit, recordActivity, notify, ACTIVITY } from "./activity";
import type { z } from "zod";
import { ORG_DEFAULT_SETTINGS, type OrgSettings } from "@/lib/org-defaults";
import type { createOrganizationSchema, inviteMemberSchema, updateMemberSchema, updateOrganizationSchema } from "@/lib/validation";

type CreateOrgInput = z.infer<typeof createOrganizationSchema>;
type UpdateOrgInput = z.infer<typeof updateOrganizationSchema>;
type InviteInput = z.infer<typeof inviteMemberSchema>;
type UpdateMemberInput = z.infer<typeof updateMemberSchema>;

export { DEFAULT_TASK_STATUSES, ORG_DEFAULT_SETTINGS } from "@/lib/org-defaults";
export type { OrgSettings } from "@/lib/org-defaults";

export function readSettings(settings: Prisma.JsonValue | null | undefined): OrgSettings {
  const value = (settings ?? {}) as Partial<OrgSettings>;
  return {
    ...ORG_DEFAULT_SETTINGS,
    ...value,
    riskThresholds: {
      ...ORG_DEFAULT_SETTINGS.riskThresholds,
      ...(value.riskThresholds ?? {}),
    },
  };
}

export async function createOrganization(userId: string, input: CreateOrgInput) {
  const baseSlug = input.slug?.trim() || slugify(input.name) || `org-${randomToken(3)}`;
  let slug = baseSlug;
  let suffix = 1;
  while (await db.organization.findUnique({ where: { slug } })) {
    suffix += 1;
    slug = `${baseSlug}-${suffix}`;
    if (suffix > 20) throw conflict("سازمانی با این شناسه قبلاً ساخته شده است.");
  }

  const org = await db.$transaction(async (tx) => {
    const created = await tx.organization.create({
      data: {
        name: input.name,
        slug,
        currency: input.currency,
        timezone: input.timezone,
        workingDays: input.workingDays,
        workdayStart: input.workdayStart,
        workdayEnd: input.workdayEnd,
        settings: ORG_DEFAULT_SETTINGS,
        memberships: {
          create: {
            userId,
            role: "OWNER",
            status: "ACTIVE",
            capacityHoursPerWeek: 40,
          },
        },
        labels: {
          create: [
            { name: "طراحی", color: "#8b5cf6" },
            { name: "توسعه", color: "#0ea5e9" },
            { name: "بازاریابی", color: "#f59e0b" },
            { name: "باگ", color: "#ef4444" },
          ],
        },
      },
    });
    await tx.auditLog.create({
      data: {
        organizationId: created.id,
        actorId: userId,
        action: "organization.created",
        entityType: "organization",
        entityId: created.id,
        metadata: { name: created.name },
      },
    });
    await tx.activity.create({
      data: {
        organizationId: created.id,
        actorId: userId,
        type: ACTIVITY.MEMBER_JOINED,
        data: { organizationName: created.name },
      },
    });
    return created;
  });

  await setActiveOrgCookie(org.id);
  return org;
}

export async function updateOrganization(ctx: OrgContext, input: UpdateOrgInput) {
  if (input.workdayEnd <= input.workdayStart) {
    throw validationError("ساعت پایان کار باید بعد از ساعت شروع باشد.");
  }
  const updated = await db.organization.update({
    where: { id: ctx.organization.id },
    data: {
      name: input.name,
      timezone: input.timezone,
      currency: input.currency,
      locale: input.locale,
      calendarSystem: input.calendarSystem,
      workingDays: input.workingDays,
      workdayStart: input.workdayStart,
      workdayEnd: input.workdayEnd,
      ...(input.settings ? { settings: { ...readSettings(ctx.organization.settings), ...input.settings } } : {}),
    },
  });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "organization.settings.updated",
    entityType: "organization",
    entityId: ctx.organization.id,
  });
  return updated;
}

export async function listMembers(ctx: OrgContext) {
  const members = await db.membership.findMany({
    where: { organizationId: ctx.organization.id, status: { not: "REMOVED" } },
    include: {
      user: { select: { id: true, name: true, email: true, avatarColor: true, jobTitle: true, lastLoginAt: true } },
      client: { select: { id: true, name: true } },
    },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });
  const pending = await db.invitation.findMany({
    where: { organizationId: ctx.organization.id, status: "PENDING" },
    include: { invitedBy: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
  return { members, pending };
}

export async function inviteMember(ctx: OrgContext, input: InviteInput) {
  if (input.role === "CLIENT" && !input.clientId) {
    throw validationError("برای نقش مشتری باید یک مشتری انتخاب شود.");
  }
  if (input.clientId) {
    const client = await db.client.findFirst({
      where: { id: input.clientId, organizationId: ctx.organization.id },
    });
    if (!client) throw notFound("مشتری انتخابی یافت نشد.");
  }

  const existingMember = await db.membership.findFirst({
    where: { organizationId: ctx.organization.id, user: { email: input.email }, status: { not: "REMOVED" } },
  });
  if (existingMember) throw conflict("این کاربر پیش‌تر عضو سازمان است.");

  const existingInvite = await db.invitation.findFirst({
    where: { organizationId: ctx.organization.id, email: input.email, status: "PENDING", expiresAt: { gt: new Date() } },
  });

  const token = randomToken(24);
  if (existingInvite) {
    await db.invitation.update({ where: { id: existingInvite.id }, data: { status: "REVOKED" } });
  }
  const invitation = await db.invitation.create({
    data: {
      organizationId: ctx.organization.id,
      email: input.email,
      role: input.role,
      invitedById: ctx.user.id,
      tokenHash: sha256(token),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
    },
  });

  const existingUser = await db.user.findUnique({ where: { email: input.email } });
  if (existingUser) {
    await db.membership.upsert({
      where: { organizationId_userId: { organizationId: ctx.organization.id, userId: existingUser.id } },
      update: { status: "INVITED", role: input.role, clientId: input.clientId, jobTitle: input.jobTitle },
      create: {
        organizationId: ctx.organization.id,
        userId: existingUser.id,
        role: input.role,
        status: "INVITED",
        clientId: input.clientId,
        jobTitle: input.jobTitle,
      },
    });
    await notify({
      organizationId: ctx.organization.id,
      userIds: [existingUser.id],
      actorId: ctx.user.id,
      type: "INVITATION",
      title: `دعوت به ${ctx.organization.name}`,
      body: `${ctx.user.name} شما را به همکاری دعوت کرده است.`,
      href: `/invite/${token}`,
    });
  }

  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.MEMBER_INVITED,
    data: { email: input.email, role: input.role },
  });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.invited",
    entityType: "invitation",
    entityId: invitation.id,
    metadata: { email: input.email, role: input.role },
  });

  return {
    invitation,
    acceptUrl: `/invite/${token}`,
    emailConfigured: false as const,
  };
}

export async function findInvitationByToken(token: string) {
  const invitation = await db.invitation.findUnique({
    where: { tokenHash: sha256(token) },
    include: { organization: { select: { id: true, name: true, logoUrl: true } }, invitedBy: { select: { name: true } } },
  });
  if (!invitation) return null;
  if (invitation.status !== "PENDING") return { ...invitation, expiredReason: "این دعوت قبلاً استفاده شده یا لغو شده است." };
  if (invitation.expiresAt.getTime() < Date.now()) return { ...invitation, expiredReason: "مهلت این دعوت به پایان رسیده است." };
  return { ...invitation, expiredReason: null };
}

export async function acceptInvitation(userId: string, userEmail: string, token: string) {
  const invitation = await findInvitationByToken(token);
  if (!invitation || invitation.expiredReason) {
    throw validationError(invitation?.expiredReason ?? "دعوت نامعتبر است.");
  }
  if (invitation.email.toLowerCase() !== userEmail.toLowerCase()) {
    throw forbidden("این دعوت برای ایمیل دیگری صادر شده است.");
  }
  await db.$transaction([
    db.invitation.update({
      where: { id: invitation.id },
      data: { status: "ACCEPTED", acceptedAt: new Date() },
    }),
    db.membership.upsert({
      where: { organizationId_userId: { organizationId: invitation.organizationId, userId } },
      update: { status: "ACTIVE", role: invitation.role, joinedAt: new Date() },
      create: {
        organizationId: invitation.organizationId,
        userId,
        role: invitation.role,
        status: "ACTIVE",
      },
    }),
  ]);
  await setActiveOrgCookie(invitation.organizationId);
  await recordActivity({
    organizationId: invitation.organizationId,
    actorId: userId,
    type: ACTIVITY.MEMBER_JOINED,
    data: { role: invitation.role },
  });
  await audit({
    organizationId: invitation.organizationId,
    actorId: userId,
    action: "member.joined",
    entityType: "membership",
    entityId: invitation.id,
  });
  return invitation.organizationId;
}

export async function updateMember(ctx: OrgContext, input: UpdateMemberInput) {
  const membership = await db.membership.findFirst({
    where: { id: input.membershipId, organizationId: ctx.organization.id },
    include: { user: { select: { name: true } } },
  });
  if (!membership) throw notFound("عضو مورد نظر یافت نشد.");
  if (membership.role === "OWNER" && input.role) {
    throw forbidden("نقش مالک سازمان قابل تغییر نیست.");
  }
  if (input.role === "CLIENT" && !input.clientId && !membership.clientId) {
    throw validationError("برای نقش مشتری باید یک مشتری انتخاب شود.");
  }
  const updated = await db.membership.update({
    where: { id: membership.id },
    data: {
      ...(input.role ? { role: input.role as Role } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.jobTitle !== undefined ? { jobTitle: input.jobTitle } : {}),
      ...(input.capacityHoursPerWeek !== undefined ? { capacityHoursPerWeek: input.capacityHoursPerWeek } : {}),
      ...(input.clientId !== undefined ? { clientId: input.clientId } : {}),
    },
  });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.updated",
    entityType: "membership",
    entityId: membership.id,
    metadata: { userId: membership.userId, role: updated.role, status: updated.status },
  });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.MEMBER_ROLE_CHANGED,
    data: { memberName: membership.user.name, role: updated.role },
  });
  return updated;
}

export async function removeMember(ctx: OrgContext, membershipId: string) {
  const membership = await db.membership.findFirst({
    where: { id: membershipId, organizationId: ctx.organization.id },
    include: { user: { select: { name: true, id: true } } },
  });
  if (!membership) throw notFound("عضو مورد نظر یافت نشد.");
  if (membership.role === "OWNER") throw forbidden("مالک سازمان قابل حذف نیست.");
  if (membership.userId === ctx.user.id) throw forbidden("نمی‌توانید خودتان را حذف کنید.");
  await db.membership.update({
    where: { id: membership.id },
    data: { status: "REMOVED" },
  });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "member.removed",
    entityType: "membership",
    entityId: membership.id,
    metadata: { userId: membership.userId },
  });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.MEMBER_REMOVED,
    data: { memberName: membership.user.name },
  });
}

export async function revokeInvitation(ctx: OrgContext, invitationId: string) {
  const invitation = await db.invitation.findFirst({
    where: { id: invitationId, organizationId: ctx.organization.id },
  });
  if (!invitation) throw notFound("دعوت یافت نشد.");
  await db.invitation.update({ where: { id: invitation.id }, data: { status: "REVOKED" } });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "invitation.revoked",
    entityType: "invitation",
    entityId: invitation.id,
  });
}
