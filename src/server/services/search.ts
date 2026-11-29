import "server-only";
import { db } from "@/lib/db";
import type { OrgContext } from "@/server/auth/context";
import { can } from "@/server/auth/context";

export type SearchResults = Awaited<ReturnType<typeof globalSearch>>;

export async function globalSearch(ctx: OrgContext, rawQuery: string) {
  const query = rawQuery.trim();
  if (query.length < 2) {
    return { projects: [], tasks: [], clients: [], people: [], files: [], query };
  }
  const clientScope = ctx.membership.clientId ?? "__none__";
  const projectScope = ctx.isClient ? { clientId: clientScope } : {};

  const [projects, tasks, clients, people, files] = await Promise.all([
    db.project.findMany({
      where: {
        organizationId: ctx.organization.id,
        status: { not: "ARCHIVED" },
        ...projectScope,
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { key: { contains: query, mode: "insensitive" } },
        ],
      },
      select: { id: true, name: true, key: true, color: true, health: true, status: true },
      take: 5,
    }),
    db.task.findMany({
      where: {
        archivedAt: null,
        ...(ctx.isClient ? { clientVisible: true } : {}),
        project: { organizationId: ctx.organization.id, ...projectScope },
        title: { contains: query, mode: "insensitive" },
      },
      select: {
        id: true,
        title: true,
        project: { select: { id: true, name: true, key: true, color: true } },
        status: { select: { name: true, category: true } },
      },
      take: 6,
    }),
    can(ctx, "client.view")
      ? db.client.findMany({
          where: {
            organizationId: ctx.organization.id,
            ...(ctx.isClient ? { id: clientScope } : {}),
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { company: { contains: query, mode: "insensitive" } },
            ],
          },
          select: { id: true, name: true, company: true },
          take: 4,
        })
      : Promise.resolve([]),
    can(ctx, "member.view")
      ? db.user.findMany({
          where: {
            memberships: { some: { organizationId: ctx.organization.id, status: "ACTIVE" } },
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
            ],
          },
          select: { id: true, name: true, email: true, avatarColor: true, jobTitle: true },
          take: 4,
        })
      : Promise.resolve([]),
    db.file.findMany({
      where: {
        organizationId: ctx.organization.id,
        deletedAt: null,
        ...(ctx.isClient ? { clientVisible: true, project: { clientId: clientScope } } : {}),
        name: { contains: query, mode: "insensitive" },
      },
      select: {
        id: true,
        name: true,
        mimeType: true,
        size: true,
        project: { select: { id: true, name: true } },
      },
      take: 4,
    }),
  ]);

  return { projects, tasks, clients, people, files, query };
}
