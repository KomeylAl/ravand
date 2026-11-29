"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import { commentSchema, reactionSchema } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import {
  addComment,
  convertCommentToTask,
  deleteComment,
  toggleReaction,
} from "@/server/services/collaboration";
import { deleteFile, saveUploadedFile } from "@/server/services/files";

export async function addCommentAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const parsed = commentSchema.parse(input);
    const mentions = Array.isArray((input as { mentions?: unknown })?.mentions)
      ? ((input as { mentions: unknown[] }).mentions.filter((m) => typeof m === "string") as string[])
      : [];
    const { comment } = await addComment(ctx, { ...parsed, mentions });
    if (parsed.entity === "task") revalidatePath(`/tasks/${parsed.entityId}`);
    else revalidatePath(`/projects/${parsed.entityId}`);
    return { id: comment.id };
  });
}

export async function deleteCommentAction(commentId: string, entity: "task" | "project", entityId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteComment(ctx, commentId);
    if (entity === "task") revalidatePath(`/tasks/${entityId}`);
    else revalidatePath(`/projects/${entityId}`);
    return { ok: true };
  });
}

export async function toggleReactionAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = reactionSchema.parse(input);
    return toggleReaction(ctx, data);
  });
}

export async function convertCommentToTaskAction(commentId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const task = await convertCommentToTask(ctx, commentId);
    revalidatePath(`/projects/${task.projectId}/board`);
    return { taskId: task.id };
  });
}

export async function uploadFileAction(formData: FormData) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const file = await saveUploadedFile(ctx, {
      formData,
      projectId: str(formData.get("projectId")),
      taskId: str(formData.get("taskId")),
      milestoneId: str(formData.get("milestoneId")),
      clientVisible: formData.get("clientVisible") === "on" || formData.get("clientVisible") === "true",
    });
    if (file.projectId) revalidatePath(`/projects/${file.projectId}/files`);
    if (file.taskId) revalidatePath(`/tasks/${file.taskId}`);
    revalidatePath("/files");
    return { id: file.id, name: file.name };
  });
}

export async function deleteFileAction(fileId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteFile(ctx, fileId);
    revalidatePath("/files");
    return { ok: true };
  });
}

function str(value: FormDataEntryValue | null): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
