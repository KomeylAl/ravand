"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import { approvalRequestSchema, approvalRespondSchema } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import { cancelApproval, requestApproval, respondApproval } from "@/server/services/approvals";

export async function requestApprovalAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = approvalRequestSchema.parse(input);
    const approval = await requestApproval(ctx, data);
    revalidatePath("/approvals");
    revalidatePath(`/projects/${approval.projectId}/approvals`);
    revalidatePath(`/projects/${approval.projectId}`);
    return { id: approval.id };
  });
}

export async function respondApprovalAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = approvalRespondSchema.parse(input);
    const approval = await respondApproval(ctx, data);
    revalidatePath("/approvals");
    revalidatePath(`/projects/${approval.projectId}/approvals`);
    revalidatePath(`/projects/${approval.projectId}`);
    revalidatePath("/dashboard");
    return { status: approval.status };
  });
}

export async function cancelApprovalAction(approvalId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await cancelApproval(ctx, approvalId);
    revalidatePath("/approvals");
    return { ok: true };
  });
}
