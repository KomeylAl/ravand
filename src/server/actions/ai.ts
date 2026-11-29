"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import { aiAskSchema, aiDraftPlanSchema as planRequestSchema } from "@/lib/validation";
import { requireOrgContext } from "@/server/auth/context";
import {
  applyDraftPlan,
  askAssistant,
  deleteConversation,
  draftPlan,
  generateProjectInsights,
} from "@/server/services/ai";

export async function askAssistantAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = aiAskSchema.parse(input);
    const result = await askAssistant(ctx, {
      conversationId: data.conversationId,
      projectId: data.projectId,
      message: data.message,
    });
    revalidatePath("/ai");
    return result;
  });
}

export async function generateInsightsAction(projectId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const result = await generateProjectInsights(ctx, projectId);
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/ai");
    return {
      insights: result.insights,
      mode: result.mode,
      notice: result.notice,
      context: {
        progress: result.context.project.progress,
        overdue: result.context.counts.overdue,
        blocked: result.context.counts.blocked,
        utilization: result.context.capacity.highestUtilization,
        marginPercent: result.context.budget.marginPercent,
      },
    };
  });
}

export async function draftPlanAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const data = planRequestSchema.parse(input);
    const result = await draftPlan(ctx, data.projectId, data.requirements);
    revalidatePath("/ai");
    return {
      plan: result.plan,
      mode: result.mode,
      notice: result.notice,
      project: { id: result.project.id, name: result.project.name },
    };
  });
}

export async function applyPlanAction(input: { projectId: string; plan: unknown; createMilestones: boolean }) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const result = await applyDraftPlan(ctx, input.projectId, input.plan, {
      createMilestones: input.createMilestones,
    });
    revalidatePath(`/projects/${input.projectId}/board`);
    revalidatePath(`/projects/${input.projectId}/milestones`);
    revalidatePath(`/projects/${input.projectId}`);
    return result;
  });
}

export async function deleteConversationAction(conversationId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteConversation(ctx, conversationId);
    revalidatePath("/ai");
    return { ok: true };
  });
}
