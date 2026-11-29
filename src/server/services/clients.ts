import "server-only";
import { db } from "@/lib/db";
import { conflict, forbidden, notFound, validationError } from "@/lib/errors";
import { toNumber } from "@/lib/format";
import type { z } from "zod";
import type { clientSchema } from "@/lib/validation";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";
import { scopedClient } from "./guards";
import { ACTIVITY, recordActivity } from "./activity";

export async function listClients(ctx: OrgContext, search?: string) {
  if (!can(ctx, "client.view") && !can(ctx, "portal.view")) {
    throw forbidden("دسترسی به مشتریان برای شما فعال نیست.");
  }
  const clients = await db.client.findMany({
    where: {
      organizationId: ctx.organization.id,
      ...(ctx.isClient ? { id: ctx.membership.clientId ?? "__none__" } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { company: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { name: "asc" },
    include: {
      projects: {
        select: { id: true, name: true, key: true, color: true, status: true, health: true, contractValue: true, currency: true },
        where: { status: { not: "ARCHIVED" } },
      },
      memberships: {
        where: { status: { in: ["ACTIVE", "INVITED"] } },
        include: { user: { select: { id: true, name: true, email: true, avatarColor: true } } },
      },
      _count: { select: { projects: true, approvals: true, contacts: true } },
    },
  });

  return clients.map((client) => {
    const contractValue = client.projects.reduce((sum, p) => sum + toNumber(p.contractValue), 0);
    return {
      ...client,
      contractValue,
      portalUsers: client.memberships,
    };
  });
}

export async function getClient(ctx: OrgContext, clientId: string) {
  const client = await scopedClient(ctx, clientId);
  if (ctx.isClient && ctx.membership.clientId !== client.id) {
    throw forbidden("دسترسی به این مشتری مجاز نیست.");
  }
  const full = await db.client.findUnique({
    where: { id: client.id },
    include: {
      contacts: { orderBy: { createdAt: "asc" } },
      memberships: {
        include: { user: { select: { id: true, name: true, email: true, avatarColor: true } } },
      },
      projects: {
        where: { status: { not: "ARCHIVED" } },
        select: {
          id: true,
          name: true,
          key: true,
          color: true,
          status: true,
          health: true,
          dueDate: true,
          contractValue: true,
          currency: true,
        },
        orderBy: { updatedAt: "desc" },
      },
      approvals: {
        where: { status: "PENDING" },
        select: { id: true, title: true, createdAt: true, projectId: true },
        orderBy: { createdAt: "asc" },
        take: 10,
      },
    },
  });
  if (!full) throw notFound("مشتری یافت نشد.");
  return full;
}

export async function createClient(ctx: OrgContext, input: z.infer<typeof clientSchema>) {
  if (!can(ctx, "client.create")) throw forbidden("اجازه ثبت مشتری را ندارید.");
  const client = await db.client.create({
    data: {
      organizationId: ctx.organization.id,
      name: input.name,
      company: input.company,
      email: input.email,
      phone: input.phone,
      notes: input.notes,
      tags: input.tags,
      isCompany: input.isCompany,
      portalEnabled: input.portalEnabled,
    },
  });
  await recordActivity({
    organizationId: ctx.organization.id,
    actorId: ctx.user.id,
    type: ACTIVITY.CLIENT_CREATED,
    data: { name: client.name },
  });
  return client;
}

export async function updateClient(ctx: OrgContext, input: z.infer<typeof clientSchema> & { id: string }) {
  const existing = await scopedClient(ctx, input.id);
  if (!can(ctx, "client.update")) throw forbidden("اجازه ویرایش مشتری را ندارید.");
  return db.client.update({
    where: { id: existing.id },
    data: {
      name: input.name,
      company: input.company,
      email: input.email,
      phone: input.phone,
      notes: input.notes,
      tags: input.tags,
      isCompany: input.isCompany,
      portalEnabled: input.portalEnabled,
    },
  });
}

export async function deleteClient(ctx: OrgContext, clientId: string) {
  const client = await scopedClient(ctx, clientId);
  if (!can(ctx, "client.delete")) throw forbidden("اجازه حذف مشتری را ندارید.");
  const projectCount = await db.project.count({ where: { clientId: client.id, status: { not: "ARCHIVED" } } });
  if (projectCount > 0) throw conflict("این مشتری پروژه فعال دارد و قابل حذف نیست.");
  await db.client.delete({ where: { id: client.id } });
}

export async function addClientContact(
  ctx: OrgContext,
  input: { clientId: string; name: string; email?: string | null; phone?: string | null; role?: string | null },
) {
  const client = await scopedClient(ctx, input.clientId);
  if (!can(ctx, "client.update")) throw forbidden("اجازه مدیریت مخاطبان را ندارید.");
  if (!input.name.trim()) throw validationError("نام مخاطب را وارد کنید.");
  return db.clientContact.create({
    data: {
      clientId: client.id,
      name: input.name.trim(),
      email: input.email || null,
      phone: input.phone || null,
      role: input.role || null,
    },
  });
}

export async function deleteClientContact(ctx: OrgContext, contactId: string) {
  const contact = await db.clientContact.findUnique({ where: { id: contactId }, include: { client: true } });
  if (!contact || contact.client.organizationId !== ctx.organization.id) throw notFound("مخاطب یافت نشد.");
  if (!can(ctx, "client.update")) throw forbidden("اجازه مدیریت مخاطبان را ندارید.");
  await db.clientContact.delete({ where: { id: contact.id } });
}
