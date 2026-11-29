"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import { notificationPreferenceSchema } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import {
  markAllNotificationsRead,
  markNotificationRead,
  setNotificationPreference,
} from "@/server/services/notifications";

export async function markNotificationReadAction(notificationId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await markNotificationRead(ctx, notificationId);
    revalidatePath("/inbox");
    return { ok: true };
  });
}

export async function markAllNotificationsReadAction() {
  return action(async () => {
    const ctx = await requireOrgContext();
    await markAllNotificationsRead(ctx);
    revalidatePath("/inbox");
    revalidatePath("/dashboard");
    return { ok: true };
  });
}

export async function setNotificationPreferenceAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = notificationPreferenceSchema.parse(input);
    await setNotificationPreference(ctx, data);
    revalidatePath("/settings/notifications");
    return { ok: true };
  });
}
