"use server";

import { revalidatePath } from "next/cache";
import { action } from "@/lib/errors";
import { requireOrgContext } from "@/server/auth/context";
import { createApiKey, createWebhook, deleteWebhook, revokeApiKey } from "@/server/services/integrations";

function revalidate() {
  revalidatePath("/settings/integrations");
}

export async function createApiKeyAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const result = await createApiKey(ctx, input as { name?: string; scopes?: string[] });
    revalidate();
    return result;
  });
}

export async function revokeApiKeyAction(keyId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await revokeApiKey(ctx, keyId);
    revalidate();
    return { ok: true };
  });
}

export async function createWebhookAction(input: unknown) {
  return action(async () => {
    const ctx = await requireOrgContext();
    const result = await createWebhook(ctx, input as { url?: string; events?: string[] });
    revalidate();
    return result;
  });
}

export async function deleteWebhookAction(webhookId: string) {
  return action(async () => {
    const ctx = await requireOrgContext();
    await deleteWebhook(ctx, webhookId);
    revalidate();
    return { ok: true };
  });
}
