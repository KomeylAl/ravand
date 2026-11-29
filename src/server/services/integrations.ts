import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { forbidden, notFound, validationError } from "@/lib/errors";
import { sha256 } from "@/server/auth/password";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { isPrivateWebhookHost, WEBHOOK_EVENTS } from "@/lib/integrations";
import { audit } from "./activity";
import { readSettings } from "./organizations";

export { WEBHOOK_EVENTS } from "@/lib/integrations";

const API_KEY_SCOPES = ["read", "write"] as const;

function requireIntegrations(ctx: OrgContext) {
  if (!can(ctx, "org.update")) throw forbidden("اجازه مدیریت اتصال‌ها را ندارید.");
  if (!readSettings(ctx.organization.settings).integrations) {
    throw forbidden("ماژول اتصال‌های خارجی در تنظیمات سازمان فعال نیست.");
  }
}

export async function listIntegrations(ctx: OrgContext) {
  if (!can(ctx, "org.update")) throw forbidden("اجازه مشاهده اتصال‌ها را ندارید.");
  const [apiKeys, webhooks, deliveries] = await Promise.all([
    db.apiKey.findMany({
      where: { organizationId: ctx.organization.id },
      select: {
        id: true,
        name: true,
        prefix: true,
        scopes: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
        createdBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.webhookEndpoint.findMany({
      where: { organizationId: ctx.organization.id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { deliveries: true } } },
    }),
    db.webhookDelivery.findMany({
      where: { endpoint: { organizationId: ctx.organization.id } },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { endpoint: { select: { url: true } } },
    }),
  ]);
  return {
    apiKeys,
    webhooks,
    deliveries,
    events: WEBHOOK_EVENTS,
    integrationsEnabled: readSettings(ctx.organization.settings).integrations,
  };
}

export async function createApiKey(ctx: OrgContext, input: { name?: string; scopes?: string[] }) {
  requireIntegrations(ctx);
  const name = input.name?.trim();
  if (!name || name.length < 2) throw validationError("نام کلید را وارد کنید.");
  const scopes = (input.scopes ?? ["read"]).filter((scope): scope is (typeof API_KEY_SCOPES)[number] =>
    API_KEY_SCOPES.includes(scope as (typeof API_KEY_SCOPES)[number]),
  );
  if (scopes.length === 0) throw validationError("حداقل یک دامنه دسترسی انتخاب کنید.");

  const token = `atf_${randomBytes(24).toString("base64url")}`;
  const key = await db.apiKey.create({
    data: {
      organizationId: ctx.organization.id,
      name: name.slice(0, 60),
      prefix: token.slice(0, 12),
      keyHash: sha256(token),
      scopes,
      createdById: ctx.user.id,
    },
  });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "integration.api_key.created",
    entityType: "ApiKey",
    entityId: key.id,
  });
  // The raw token is returned exactly once and never persisted.
  return { id: key.id, token, name: key.name };
}

export async function revokeApiKey(ctx: OrgContext, keyId: string) {
  requireIntegrations(ctx);
  const key = await db.apiKey.findFirst({ where: { id: keyId, organizationId: ctx.organization.id } });
  if (!key) throw notFound("کلید یافت نشد.");
  await db.apiKey.update({ where: { id: key.id }, data: { revokedAt: new Date() } });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "integration.api_key.revoked",
    entityType: "ApiKey",
    entityId: key.id,
  });
}

export async function createWebhook(ctx: OrgContext, input: { url?: string; events?: string[] }) {
  requireIntegrations(ctx);
  const url = input.url?.trim();
  if (!url) throw validationError("آدرس وبهوک را وارد کنید.");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw validationError("آدرس وبهوک معتبر نیست.");
  }
  if (!["http:", "https:"].includes(parsed.protocol)) throw validationError("آدرس وبهوک باید http یا https باشد.");
  if (isPrivateWebhookHost(parsed.hostname)) {
    throw validationError("آدرس وبهوک نباید به شبکه داخلی یا localhost اشاره کند.");
  }
  const events = (input.events ?? []).filter((event): event is (typeof WEBHOOK_EVENTS)[number] =>
    WEBHOOK_EVENTS.includes(event as (typeof WEBHOOK_EVENTS)[number]),
  );
  if (events.length === 0) throw validationError("حداقل یک رویداد انتخاب کنید.");

  const endpoint = await db.webhookEndpoint.create({
    data: {
      organizationId: ctx.organization.id,
      url: parsed.toString(),
      secret: randomBytes(32).toString("hex"),
      events,
    },
  });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "integration.webhook.created",
    entityType: "WebhookEndpoint",
    entityId: endpoint.id,
  });
  return { id: endpoint.id, secret: endpoint.secret };
}

export async function deleteWebhook(ctx: OrgContext, webhookId: string) {
  requireIntegrations(ctx);
  const endpoint = await db.webhookEndpoint.findFirst({
    where: { id: webhookId, organizationId: ctx.organization.id },
  });
  if (!endpoint) throw notFound("وبهوک یافت نشد.");
  await db.webhookEndpoint.delete({ where: { id: endpoint.id } });
  await audit({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    action: "integration.webhook.deleted",
    entityType: "WebhookEndpoint",
    entityId: endpoint.id,
  });
}
