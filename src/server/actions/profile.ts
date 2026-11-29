"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { fieldErrors, profileSchema } from "@/lib/validation";
import { rateLimit } from "@/lib/rate-limit";
import { hashPassword, sha256, verifyPassword } from "@/server/auth/password";
import { SESSION_COOKIE } from "@/server/auth/session";
import { requireUser } from "@/server/auth/context";
import { audit } from "@/server/services/activity";
import { cookies } from "next/headers";

export type ProfileState = { error?: string; success?: string; fieldErrors?: Record<string, string> };

export async function updateProfileAction(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse({
    name: formData.get("name"),
    jobTitle: formData.get("jobTitle"),
    phone: formData.get("phone"),
    timezone: formData.get("timezone") ?? "Asia/Tehran",
    locale: formData.get("locale") ?? "fa-IR",
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  await db.user.update({
    where: { id: user.id },
    data: {
      name: parsed.data.name,
      jobTitle: parsed.data.jobTitle,
      phone: parsed.data.phone,
      timezone: parsed.data.timezone,
      locale: parsed.data.locale,
    },
  });
  await audit({ actorId: user.id, action: "profile.update", entityType: "User", entityId: user.id });
  revalidatePath("/settings/profile");
  return { success: "پروفایل با موفقیت به‌روزرسانی شد." };
}

export async function changePasswordAction(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await requireUser();
  const limit = await rateLimit(`password:${user.id}`, 5, 15 * 60 * 1000);
  if (!limit.allowed) return { error: "تعداد تلاش‌ها زیاد است. کمی بعد دوباره تلاش کنید." };

  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  if (newPassword.length < 8) return { fieldErrors: { newPassword: "رمز عبور باید حداقل ۸ کاراکتر باشد." } };
  if (newPassword !== confirmPassword) return { fieldErrors: { confirmPassword: "تکرار رمز عبور مطابقت ندارد." } };

  const dbUser = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!dbUser || (dbUser.passwordHash && !(await verifyPassword(currentPassword, dbUser.passwordHash)))) {
    return { fieldErrors: { currentPassword: "رمز عبور فعلی صحیح نیست." } };
  }

  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  const passwordHash = await hashPassword(newPassword);
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    await tx.session.deleteMany({
      where: { userId: user.id, ...(token ? { id: { not: sha256(token) } } : {}) },
    });
  });
  await audit({ actorId: user.id, action: "profile.password_change", entityType: "User", entityId: user.id });
  return {
    success: dbUser.passwordHash
      ? "رمز عبور تغییر کرد و نشست‌های دیگر بسته شدند."
      : "رمز عبور تعیین شد. اکنون می‌توانید با ایمیل و رمز هم وارد شوید.",
  };
}
