"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import { dependencySchema, moveTaskSchema, taskSchema, updateTaskSchema } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import {
  addTaskDependency,
  createTask,
  deleteTask,
  moveTask,
  removeTaskDependency,
  toggleTaskComplete,
  updateTask,
} from "@/server/services/tasks";

export async function createTaskAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = taskSchema.parse(input);
    const task = await createTask(ctx, data);
    revalidatePath(`/projects/${task.projectId}`);
    revalidatePath(`/projects/${task.projectId}/board`);
    revalidatePath(`/projects/${task.projectId}/list`);
    revalidatePath("/my-work");
    revalidatePath("/dashboard");
    return { id: task.id };
  });
}

export async function updateTaskAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = updateTaskSchema.parse(input);
    const task = await updateTask(ctx, data);
    revalidatePath(`/tasks/${task.id}`);
    revalidatePath(`/projects/${task.projectId}`);
    revalidatePath(`/projects/${task.projectId}/board`);
    revalidatePath(`/projects/${task.projectId}/list`);
    revalidatePath("/my-work");
    revalidatePath("/dashboard");
    return { id: task.id };
  });
}

export async function moveTaskAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = moveTaskSchema.parse(input);
    const task = await moveTask(ctx, data);
    revalidatePath(`/projects/${task.projectId}`);
    revalidatePath(`/projects/${task.projectId}/board`);
    revalidatePath(`/projects/${task.projectId}/list`);
    revalidatePath("/my-work");
    revalidatePath("/dashboard");
    return { statusId: task.statusId, sortOrder: task.sortOrder };
  });
}

export async function toggleTaskAction(taskId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const task = await toggleTaskComplete(ctx, taskId);
    revalidatePath(`/projects/${task.projectId}`);
    revalidatePath(`/projects/${task.projectId}/board`);
    revalidatePath(`/projects/${task.projectId}/list`);
    revalidatePath(`/tasks/${task.id}`);
    revalidatePath("/my-work");
    revalidatePath("/dashboard");
    return { completed: task.completedAt !== null };
  });
}

export async function deleteTaskAction(taskId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const result = await deleteTask(ctx, taskId);
    revalidatePath(`/projects/${result.projectId}`);
    revalidatePath(`/projects/${result.projectId}/board`);
    revalidatePath(`/projects/${result.projectId}/list`);
    revalidatePath("/my-work");
    revalidatePath("/dashboard");
    return { ok: true };
  });
}

export async function addDependencyAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = dependencySchema.parse(input);
    await addTaskDependency(ctx, data);
    revalidatePath(`/tasks/${data.toTaskId}`);
    revalidatePath(`/tasks/${data.fromTaskId}`);
    return { ok: true };
  });
}

export async function removeDependencyAction(dependencyId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await removeTaskDependency(ctx, dependencyId);
    revalidatePath("/my-work");
    return { ok: true };
  });
}
