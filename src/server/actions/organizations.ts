"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { AppError, action, forbidden, notFound } from "@/lib/errors";
import { fieldErrors, createOrganizationSchema, inviteMemberSchema, updateMemberSchema, updateOrganizationSchema } from "@/lib/validation";
import { getSessionUser, setActiveOrgCookie } from "@/server/auth/session";
import { requireOrgContext } from "@/server/auth/context";
import { ensure } from "@/server/auth/context";
import {
  acceptInvitation,
  createOrganization,
  findInvitationByToken,
  inviteMember,
  removeMember,
  revokeInvitation,
  updateMember,
  updateOrganization,
} from "@/server/services/organizations";

export type OnboardingState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

export async function createOrganizationAction(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const workingDays = formData.getAll("workingDays").map((d) => Number(d)).filter((d) => !Number.isNaN(d));
  const parsed = createOrganizationSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") || undefined,
    currency: formData.get("currency") ?? "IRT",
    timezone: formData.get("timezone") ?? "Asia/Tehran",
    workingDays: workingDays.length ? workingDays : [0, 1, 2, 3, 4, 5],
    workdayStart: formData.get("workdayStart") ?? 540,
    workdayEnd: formData.get("workdayEnd") ?? 1080,
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  try {
    await createOrganization(user.id, parsed.data);
  } catch (error) {
    if (error instanceof AppError) return { error: error.message };
    throw error;
  }
  redirect("/dashboard?onboarding=1");
}

export async function switchOrganizationAction(organizationId: string) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const membership = await db.membership.findFirst({
    where: { userId: user.id, organizationId, status: "ACTIVE" },
  });
  if (!membership) throw forbidden("شما عضو این سازمان نیستید.");
  await setActiveOrgCookie(organizationId);
  redirect("/dashboard");
}

export async function updateOrganizationAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "org.update");
    const data = updateOrganizationSchema.parse(input);
    const org = await updateOrganization(ctx, data);
    return { id: org.id };
  });
}

export async function inviteMemberAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "member.invite");
    const data = inviteMemberSchema.parse(input);
    const result = await inviteMember(ctx, data);
    return { acceptUrl: result.acceptUrl, invitationId: result.invitation.id };
  });
}

export async function updateMemberAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "member.update");
    const data = updateMemberSchema.parse(input);
    await updateMember(ctx, data);
    return { ok: true };
  });
}

export async function removeMemberAction(membershipId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "member.remove");
    await removeMember(ctx, membershipId);
    return { ok: true };
  });
}

export async function revokeInvitationAction(invitationId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "member.invite");
    await revokeInvitation(ctx, invitationId);
    return { ok: true };
  });
}

export async function acceptInviteAction(token: string) {
  return action(async () => {
    const user = await getSessionUser();
    if (!user) throw new AppError("AUTHENTICATION_ERROR", "برای پذیرش دعوت وارد شوید.");
    const invite = await findInvitationByToken(token);
    if (!invite) throw notFound("دعوت یافت نشد.");
    await acceptInvitation(user.id, user.email, token);
    return { organizationId: invite.organizationId };
  });
}
