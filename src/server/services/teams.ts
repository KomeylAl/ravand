import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { conflict, forbidden, notFound, validationError } from "@/lib/errors";
import type { z } from "zod";
import type { teamMemberSchema, teamSchema } from "@/lib/validation";
import type { OrgContext } from "@/server/auth/context";
import { assertMemberOfOrg, can } from "@/server/auth/context";
import { scopedTeam } from "./guards";
import { ACTIVITY, recordActivity } from "./activity";

export async function listTeams(ctx: OrgContext) {
  const teams = await db.team.findMany({
    where: { organizationId: ctx.organization.id },
    orderBy: { name: "asc" },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, avatarColor: true, jobTitle: true } } },
        orderBy: { createdAt: "asc" },
      },
      _count: { select: { projects: true, tasks: true } },
    },
  });

  const taskStats = await db.task.findMany({
    where: { teamId: { in: teams.map((t) => t.id) }, archivedAt: null },
    select: { teamId: true, status: { select: { category: true } } },
  });

  return teams.map((team) => {
    const tasks = taskStats.filter((t) => t.teamId === team.id);
    const done = tasks.filter((t) => t.status.category === "DONE").length;
    return {
      ...team,
      memberCount: team.members.length,
      doneTasks: done,
      totalTasks: tasks.length,
      progress: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
    };
  });
}

export async function getTeam(ctx: OrgContext, teamId: string) {
  const team = await db.team.findFirst({
    where: { id: teamId, organizationId: ctx.organization.id },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, email: true, avatarColor: true, jobTitle: true } } },
        orderBy: { createdAt: "asc" },
      },
      projects: {
        where: { status: { not: "ARCHIVED" } },
        select: { id: true, name: true, key: true, color: true, status: true, health: true, dueDate: true },
        orderBy: { updatedAt: "desc" },
      },
    },
  });
  if (!team) throw notFound("تیم یافت نشد.");
  return team;
}

export async function createTeam(ctx: OrgContext, input: z.infer<typeof teamSchema>) {
  if (!can(ctx, "team.create")) throw forbidden("اجازه ساخت تیم را ندارید.");
  const memberIds = Array.from(new Set([ctx.user.id, ...(input.leadId ? [input.leadId] : []), ...input.memberIds]));
  for (const userId of memberIds) {
    const membership = await assertMemberOfOrg(ctx.organization.id, userId);
    if (!membership) throw validationError("اعضای تیم باید عضو سازمان باشند.");
  }

  try {
    const team = await db.team.create({
      data: {
        organizationId: ctx.organization.id,
        name: input.name,
        description: input.description,
        color: input.color,
        capacityHoursPerWeek: input.capacityHoursPerWeek,
        members: {
          create: memberIds.map((userId) => ({
            userId,
            role: userId === input.leadId ? "LEAD" : "MEMBER",
          })),
        },
      },
    });
    await recordActivity({
      organizationId: ctx.organization.id,
      actorId: ctx.user.id,
      type: ACTIVITY.TEAM_CREATED,
      data: { name: team.name },
    });
    return team;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("تیمی با این نام در سازمان وجود دارد.");
    }
    throw error;
  }
}

export async function updateTeam(ctx: OrgContext, input: z.infer<typeof teamSchema> & { id: string }) {
  const team = await scopedTeam(ctx, input.id);
  if (!can(ctx, "team.update")) throw forbidden("اجازه ویرایش تیم را ندارید.");
  try {
    return await db.$transaction(async (tx) => {
      const updated = await tx.team.update({
        where: { id: team.id },
        data: {
          name: input.name,
          description: input.description,
          color: input.color,
          capacityHoursPerWeek: input.capacityHoursPerWeek,
        },
      });
      await tx.teamMember.deleteMany({ where: { teamId: team.id } });
      const ids = Array.from(new Set([ctx.user.id, ...(input.leadId ? [input.leadId] : []), ...input.memberIds]));
      await tx.teamMember.createMany({
        data: ids.map((userId) => ({ teamId: team.id, userId, role: userId === input.leadId ? "LEAD" : "MEMBER" })),
        skipDuplicates: true,
      });
      return updated;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("تیمی با این نام در سازمان وجود دارد.");
    }
    throw error;
  }
}

export async function addTeamMember(ctx: OrgContext, input: z.infer<typeof teamMemberSchema>) {
  const team = await scopedTeam(ctx, input.teamId);
  if (!can(ctx, "team.member.manage")) throw forbidden("اجازه مدیریت اعضا را ندارید.");
  const membership = await assertMemberOfOrg(ctx.organization.id, input.userId);
  if (!membership) throw validationError("کاربر عضو سازمان نیست.");
  return db.teamMember.upsert({
    where: { teamId_userId: { teamId: team.id, userId: input.userId } },
    update: { role: input.role },
    create: { teamId: team.id, userId: input.userId, role: input.role },
  });
}

export async function removeTeamMember(ctx: OrgContext, teamId: string, userId: string) {
  const team = await scopedTeam(ctx, teamId);
  if (!can(ctx, "team.member.manage")) throw forbidden("اجازه مدیریت اعضا را ندارید.");
  await db.teamMember.deleteMany({ where: { teamId: team.id, userId } });
}

export async function deleteTeam(ctx: OrgContext, teamId: string) {
  const team = await scopedTeam(ctx, teamId);
  if (!can(ctx, "team.delete")) throw forbidden("اجازه حذف تیم را ندارید.");
  await db.team.delete({ where: { id: team.id } });
}
