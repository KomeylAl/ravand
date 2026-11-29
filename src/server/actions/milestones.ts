"use server";

import { revalidatePath } from "next/cache";
import type { MilestoneStatus } from "@prisma/client";
import { action } from "@/lib/errors";
import { cuid, milestoneSchema } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import {
  createMilestone,
  deleteMilestone,
  setMilestoneStatus,
  updateMilestone,
} from "@/server/services/milestones";

export async function createMilestoneAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = milestoneSchema.parse(input);
    const milestone = await createMilestone(ctx, data);
    revalidatePath(`/projects/${milestone.projectId}/milestones`);
    revalidatePath(`/projects/${milestone.projectId}`);
    revalidatePath("/calendar");
    return { id: milestone.id };
  });
}

export async function updateMilestoneAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const parsed = milestoneSchema.extend({ id: cuid }).parse(input);
    const milestone = await updateMilestone(ctx, parsed);
    revalidatePath(`/projects/${milestone.projectId}/milestones`);
    revalidatePath(`/projects/${milestone.projectId}`);
    return { id: milestone.id };
  });
}

export async function setMilestoneStatusAction(milestoneId: string, status: MilestoneStatus) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const milestone = await setMilestoneStatus(ctx, milestoneId, status);
    revalidatePath(`/projects/${milestone.projectId}/milestones`);
    revalidatePath(`/projects/${milestone.projectId}`);
    revalidatePath("/calendar");
    return { status: milestone.status };
  });
}

export async function deleteMilestoneAction(milestoneId: string, projectId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteMilestone(ctx, milestoneId);
    revalidatePath(`/projects/${projectId}/milestones`);
    return { ok: true };
  });
}
