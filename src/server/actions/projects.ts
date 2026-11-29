"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import { projectSchema, updateProjectSchema } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import {
  archiveProject,
  createProject,
  deleteProject,
  recomputeOrganizationHealth,
  recomputeProjectHealth,
  updateProject,
} from "@/server/services/projects";
import { ensure } from "@/server/auth/context";

export async function createProjectAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "project.create");
    const data = projectSchema.parse(input);
    const project = await createProject(ctx, data);
    revalidatePath("/projects");
    revalidatePath("/dashboard");
    return { id: project.id };
  });
}

export async function updateProjectAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "project.update");
    const data = updateProjectSchema.parse(input);
    const project = await updateProject(ctx, data);
    revalidatePath("/projects");
    revalidatePath(`/projects/${project.id}`);
    revalidatePath(`/projects/${project.id}/settings`);
    revalidatePath("/dashboard");
    return { id: project.id };
  });
}

export async function archiveProjectAction(projectId: string, archive: boolean) {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "project.archive");
    await archiveProject(ctx, projectId, archive);
    revalidatePath("/projects");
    revalidatePath(`/projects/${projectId}`);
    return { ok: true };
  });
}

export async function deleteProjectAction(projectId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "project.delete");
    await deleteProject(ctx, projectId);
    revalidatePath("/projects");
    revalidatePath("/dashboard");
    return { ok: true };
  });
}

export async function refreshProjectHealthAction(projectId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const report = await recomputeProjectHealth(ctx, projectId);
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/dashboard");
    return {
      health: report.health,
      score: report.score,
      signals: report.signals.map((s) => ({ id: s.id, title: s.title, severity: s.severity })),
    };
  });
}

export async function refreshAllHealthAction() {
  return action(async () => {
    const ctx = await requireOrgContext();
    ensure(ctx, "project.update");
    await recomputeOrganizationHealth(ctx);
    revalidatePath("/projects");
    revalidatePath("/dashboard");
    return { ok: true };
  });
}
