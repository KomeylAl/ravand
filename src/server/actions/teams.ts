"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import { cuid, teamMemberSchema, teamSchema } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import {
  addTeamMember,
  createTeam,
  deleteTeam,
  removeTeamMember,
  updateTeam,
} from "@/server/services/teams";

export async function createTeamAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = teamSchema.parse(input);
    const team = await createTeam(ctx, data);
    revalidatePath("/teams");
    return { id: team.id };
  });
}

export async function updateTeamAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const parsed = teamSchema.extend({ id: cuid }).parse(input);
    const team = await updateTeam(ctx, parsed);
    revalidatePath("/teams");
    revalidatePath(`/teams/${team.id}`);
    return { id: team.id };
  });
}

export async function addTeamMemberAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = teamMemberSchema.parse(input);
    await addTeamMember(ctx, data);
    revalidatePath(`/teams/${data.teamId}`);
    revalidatePath("/teams");
    return { ok: true };
  });
}

export async function removeTeamMemberAction(teamId: string, userId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await removeTeamMember(ctx, teamId, userId);
    revalidatePath(`/teams/${teamId}`);
    revalidatePath("/teams");
    return { ok: true };
  });
}

export async function deleteTeamAction(teamId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteTeam(ctx, teamId);
    revalidatePath("/teams");
    return { ok: true };
  });
}
