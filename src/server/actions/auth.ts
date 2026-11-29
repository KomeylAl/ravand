"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { pickAvatarColor } from "@/lib/avatars";
import { randomToken } from "@/lib/utils";
import {
  fieldErrors,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation";
import { hashPassword, sha256, verifyPassword } from "@/server/auth/password";
import { createSession, destroySession } from "@/server/auth/session";
import { audit } from "@/server/services/activity";
import { acceptInvitation, findInvitationByToken } from "@/server/services/organizations";

export type AuthState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  success?: string;
  devLink?: string;
};

async function requestMeta() {
  const h = await headers();
  return {
    ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "unknown",
    userAgent: h.get("user-agent") ?? undefined,
  };
}

export async function registerAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const meta = await requestMeta();
  const limit = await rateLimit(`register:${meta.ip}`, 8, 15 * 60_000);
  if (!limit.allowed) return { error: "تعداد تلاش‌ها زیاد است. کمی بعد دوباره امتحان کنید." };

  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    inviteToken: formData.get("inviteToken") || undefined,
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const input = parsed.data;

  const invite = input.inviteToken ? await findInvitationByToken(input.inviteToken) : null;
  if (invite && invite.email.toLowerCase() !== input.email) {
    return { fieldErrors: { email: "این دعوت برای ایمیل دیگری صادر شده است." } };
  }

  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing) {
    return { fieldErrors: { email: "حسابی با این ایمیل وجود دارد. وارد شوید." } };
  }

  const user = await db.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      avatarColor: pickAvatarColor(),
      lastLoginAt: new Date(),
    },
  });

  await createSession(user.id, meta);
  await audit({ actorId: user.id, action: "auth.register", entityType: "user", entityId: user.id, ip: meta.ip });
  logger.info("auth.register", { userId: user.id });

  if (input.inviteToken) {
    try {
      await acceptInvitation(user.id, user.email, input.inviteToken);
      redirect("/dashboard");
    } catch (error) {
      if (isRedirect(error)) throw error;
      logger.warn("auth.invite.accept.failed", { userId: user.id });
      redirect("/onboarding");
    }
  }

  const membership = await db.membership.findFirst({ where: { userId: user.id, status: "ACTIVE" } });
  redirect(membership ? "/dashboard" : "/onboarding");
}

export async function loginAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const meta = await requestMeta();
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const limit = await rateLimit(`login:${parsed.data.email}:${meta.ip}`, 8, 10 * 60_000);
  if (!limit.allowed) return { error: "تعداد تلاش‌های ورود زیاد است. چند دقیقه بعد دوباره تلاش کنید." };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  const valid = user?.passwordHash
    ? await verifyPassword(parsed.data.password, user.passwordHash)
    : false;
  if (!user || !valid) {
    await audit({
      actorId: user?.id ?? null,
      action: "auth.login.failed",
      entityType: "user",
      entityId: user?.id,
      metadata: { email: parsed.data.email },
      ip: meta.ip,
    });
    return { error: "ایمیل یا رمز عبور درست نیست." };
  }

  await db.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user.id, meta);
  await audit({ actorId: user.id, action: "auth.login", entityType: "user", entityId: user.id, ip: meta.ip });

  const membership = await db.membership.findFirst({
    where: { userId: user.id, status: "ACTIVE" },
  });
  redirect(membership ? "/dashboard" : "/onboarding");
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function forgotPasswordAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const meta = await requestMeta();
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const limit = await rateLimit(`forgot:${meta.ip}`, 5, 15 * 60_000);
  if (!limit.allowed) return { error: "تعداد درخواست‌ها زیاد است. کمی بعد تلاش کنید." };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (user) {
    const token = randomToken(32);
    await db.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + 60 * 60_000),
      },
    });
    await audit({
      organizationId: null,
      actorId: user.id,
      action: "auth.password.reset_requested",
      entityType: "user",
      entityId: user.id,
      ip: meta.ip,
    });
    if (process.env.NODE_ENV !== "production") {
      return {
        success: "اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی برای آن ارسال می‌شود.",
        devLink: `/reset-password/${token}`,
      };
    }
  }
  return {
    success: "اگر حسابی با این ایمیل وجود داشته باشد، لینک بازیابی برای آن ارسال می‌شود.",
  };
}

export async function resetPasswordAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const record = await db.passwordResetToken.findUnique({
    where: { tokenHash: sha256(parsed.data.token) },
  });
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    return { error: "لینک بازیابی نامعتبر یا منقضی شده است." };
  }

  await db.$transaction([
    db.user.update({
      where: { id: record.userId },
      data: { passwordHash: await hashPassword(parsed.data.password) },
    }),
    db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    db.session.deleteMany({ where: { userId: record.userId } }),
  ]);
  await audit({
    organizationId: null,
    actorId: record.userId,
    action: "auth.password.reset",
    entityType: "user",
    entityId: record.userId,
  });

  redirect("/login?reset=1");
}

function isRedirect(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

export async function loginAndAcceptInviteAction(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const meta = await requestMeta();
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const token = String(formData.get("inviteToken") ?? "");
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const limit = await rateLimit(`login:${parsed.data.email}:${meta.ip}`, 8, 10 * 60_000);
  if (!limit.allowed) return { error: "تعداد تلاش‌های ورود زیاد است. کمی بعد تلاش کنید." };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  const valid = user?.passwordHash
    ? await verifyPassword(parsed.data.password, user.passwordHash)
    : false;
  if (!user || !valid) return { error: "ایمیل یا رمز عبور درست نیست." };

  const invite = await findInvitationByToken(token);
  if (!invite || invite.expiredReason) {
    return { error: invite?.expiredReason ?? "دعوت نامعتبر است." };
  }
  if (invite.email.toLowerCase() !== user.email) {
    return { error: "این دعوت برای ایمیل دیگری صادر شده است." };
  }

  await createSession(user.id, meta);
  await acceptInvitation(user.id, user.email, token);
  redirect("/dashboard");
}
