import "server-only";
import { createHmac } from "node:crypto";
import { after } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { WebhookEvent } from "@/lib/integrations";
import { logger } from "@/lib/logger";
import type { ActivityType } from "./activity";

const EVENT_FOR_ACTIVITY: Partial<Record<ActivityType, WebhookEvent>> = {
  TASK_CREATED: "task.created",
  TASK_COMPLETED: "task.completed",
  TASK_ASSIGNED: "task.assigned",
  PROJECT_HEALTH_CHANGED: "project.health_changed",
  APPROVAL_REQUESTED: "approval.requested",
  APPROVAL_APPROVED: "approval.responded",
  APPROVAL_CHANGES_REQUESTED: "approval.responded",
  MILESTONE_COMPLETED: "milestone.completed",
};

const DELIVERY_TIMEOUT_MS = 5_000;

export type WebhookPayload = {
  event: WebhookEvent;
  occurredAt: string;
  organizationId: string;
  projectId: string | null;
  data: Prisma.InputJsonValue;
};

/** Queues delivery after the response is sent so user actions stay fast. */
export function queueActivityWebhook(input: {
  organizationId: string;
  type: ActivityType;
  projectId?: string | null;
  data?: Prisma.InputJsonValue;
}) {
  const event = EVENT_FOR_ACTIVITY[input.type];
  if (!event) return;
  const payload: WebhookPayload = {
    event,
    occurredAt: new Date().toISOString(),
    organizationId: input.organizationId,
    projectId: input.projectId ?? null,
    data: input.data ?? {},
  };
  try {
    after(async () => {
      await dispatchWebhookEvent(input.organizationId, payload);
    });
  } catch {
    // Outside a request scope (e.g. scripts) there is nothing to deliver.
  }
}

async function dispatchWebhookEvent(organizationId: string, payload: WebhookPayload) {
  try {
    const endpoints = await db.webhookEndpoint.findMany({
      where: { organizationId, isActive: true, events: { has: payload.event } },
    });
    await Promise.all(endpoints.map((endpoint) => deliver(endpoint, payload)));
  } catch (error) {
    logger.error("webhook.dispatch_failed", { organizationId, event: payload.event, error });
  }
}

async function deliver(
  endpoint: { id: string; url: string; secret: string },
  payload: WebhookPayload,
) {
  const body = JSON.stringify(payload);
  const signature = createHmac("sha256", endpoint.secret).update(body).digest("hex");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DELIVERY_TIMEOUT_MS);
  let statusCode: number | null = null;
  let error: string | null = null;
  let deliveredAt: Date | null = null;

  try {
    const response = await fetch(endpoint.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "user-agent": "Ravand-Webhook/1.0",
        "x-ravand-event": payload.event,
        "x-ravand-signature": `sha256=${signature}`,
      },
      body,
      signal: controller.signal,
      redirect: "error",
      cache: "no-store",
    });
    statusCode = response.status;
    if (response.ok) deliveredAt = new Date();
    else error = `HTTP ${response.status}`;
  } catch (cause) {
    error = cause instanceof Error && cause.name === "AbortError" ? "timeout" : "network_error";
  } finally {
    clearTimeout(timer);
  }

  try {
    await db.webhookDelivery.create({
      data: {
        endpointId: endpoint.id,
        eventType: payload.event,
        payload: payload as unknown as Prisma.InputJsonValue,
        statusCode,
        error,
        attempts: 1,
        deliveredAt,
      },
    });
  } catch (cause) {
    logger.error("webhook.delivery_record_failed", { endpointId: endpoint.id, error: cause });
  }
}
