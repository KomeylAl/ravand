"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import { calendarEventSchema } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import { createCalendarEvent, deleteCalendarEvent } from "@/server/services/calendar";

export async function createCalendarEventAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = calendarEventSchema.parse(input);
    const event = await createCalendarEvent(ctx, data);
    revalidatePath("/calendar");
    return { id: event.id };
  });
}

export async function deleteCalendarEventAction(eventId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteCalendarEvent(ctx, eventId);
    revalidatePath("/calendar");
    return { ok: true };
  });
}
