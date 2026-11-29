import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Membership, Organization, Project, User } from "@prisma/client";
import { db } from "@/lib/db";
import type { OrgContext } from "@/server/auth/context";
import { updateProject } from "@/server/services/projects";

type Fixture = {
  organization: Organization;
  owner: User;
  ownerMembership: Membership;
  project: Project;
  memberA: User;
  memberB: User;
};

const suffix = randomUUID().slice(0, 8);
const createdOrgIds: string[] = [];
const createdUserIds: string[] = [];

function ctxFor(fixture: Fixture): OrgContext {
  return {
    user: {
      id: fixture.owner.id,
      name: fixture.owner.name,
      email: fixture.owner.email,
      avatarColor: fixture.owner.avatarColor,
      jobTitle: fixture.owner.jobTitle,
      locale: fixture.owner.locale,
      timezone: fixture.owner.timezone,
      theme: fixture.owner.theme,
      createdAt: fixture.owner.createdAt,
    },
    organization: fixture.organization,
    membership: fixture.ownerMembership,
    role: fixture.ownerMembership.role,
    isClient: false,
  };
}

async function createUser(label: string) {
  const user = await db.user.create({
    data: { email: `project-members-${label}-${suffix}@test.local`, name: `کاربر ${label}`, passwordHash: "scrypt$16384$8$1$00$00" },
  });
  createdUserIds.push(user.id);
  return user;
}

let fixture: Fixture;

beforeAll(async () => {
  const organization = await db.organization.create({
    data: { name: `سازمان آزمایشی اعضا ${suffix}`, slug: `project-members-${suffix}` },
  });
  createdOrgIds.push(organization.id);

  const owner = await createUser("owner");
  const ownerMembership = await db.membership.create({
    data: { organizationId: organization.id, userId: owner.id, role: "OWNER" },
  });
  const memberA = await createUser("a");
  const memberB = await createUser("b");
  for (const user of [memberA, memberB]) {
    await db.membership.create({
      data: { organizationId: organization.id, userId: user.id, role: "MEMBER" },
    });
  }

  const project = await db.project.create({
    data: {
      organizationId: organization.id,
      name: "پروژه عضویت",
      key: `PM${suffix.slice(0, 4).toUpperCase()}`,
      ownerId: owner.id,
      visibility: "RESTRICTED",
      members: { create: [{ userId: owner.id, role: "OWNER" }] },
    },
  });

  fixture = { organization, owner, ownerMembership, project, memberA, memberB };
});

afterAll(async () => {
  try {
    if (createdOrgIds.length > 0) {
      await db.organization.deleteMany({ where: { id: { in: createdOrgIds } } });
    }
    if (createdUserIds.length > 0) {
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  } finally {
    await db.$disconnect();
  }
});

async function memberIdsInDb() {
  const rows = await db.projectMember.findMany({
    where: { projectId: fixture.project.id },
    select: { userId: true },
  });
  return rows.map((row) => row.userId).sort();
}

describe("updateProject member sync", () => {
  it("adds a member and keeps members added after the form was rendered", async () => {
    await updateProject(ctxFor(fixture), {
      id: fixture.project.id,
      memberIds: [fixture.owner.id, fixture.memberA.id],
      knownMemberIds: [fixture.owner.id],
    });
    expect(await memberIdsInDb()).toEqual([fixture.owner.id, fixture.memberA.id].sort());

    // A stale save from a form rendered before memberA was added.
    await updateProject(ctxFor(fixture), {
      id: fixture.project.id,
      memberIds: [fixture.owner.id],
      knownMemberIds: [fixture.owner.id],
    });
    expect(await memberIdsInDb()).toEqual([fixture.owner.id, fixture.memberA.id].sort());
  });

  it("still removes members the form knew about and deliberately unchecked", async () => {
    await updateProject(ctxFor(fixture), {
      id: fixture.project.id,
      memberIds: [fixture.owner.id, fixture.memberA.id, fixture.memberB.id],
      knownMemberIds: [fixture.owner.id, fixture.memberA.id],
    });
    expect(await memberIdsInDb()).toEqual([fixture.owner.id, fixture.memberA.id, fixture.memberB.id].sort());

    await updateProject(ctxFor(fixture), {
      id: fixture.project.id,
      memberIds: [fixture.owner.id, fixture.memberB.id],
      knownMemberIds: [fixture.owner.id, fixture.memberA.id, fixture.memberB.id],
    });
    expect(await memberIdsInDb()).toEqual([fixture.owner.id, fixture.memberB.id].sort());
  });

  it("never drops the owner or manager membership", async () => {
    await updateProject(ctxFor(fixture), {
      id: fixture.project.id,
      managerId: fixture.memberB.id,
      memberIds: [fixture.owner.id],
      knownMemberIds: [fixture.owner.id, fixture.memberB.id],
    });
    expect(await memberIdsInDb()).toEqual([fixture.owner.id, fixture.memberB.id].sort());
  });
});