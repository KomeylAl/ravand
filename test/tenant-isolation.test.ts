import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client, Membership, Organization, Project, User } from "@prisma/client";
import { db } from "@/lib/db";
import {
  scopedApproval,
  scopedClient,
  scopedFile,
  scopedMilestone,
  scopedProject,
  scopedTask,
} from "@/server/services/guards";
import type { OrgContext } from "@/server/auth/context";

type Bootstrap = {
  organization: Organization;
  user: User;
  membership: Membership;
  client: Client;
  project: Project;
};

const suffix = randomUUID().slice(0, 8);
const createdOrgIds: string[] = [];
const createdUserIds: string[] = [];

async function bootstrap(label: string): Promise<Bootstrap> {
  const organization = await db.organization.create({
    data: { name: `سازمان آزمایشی ${label}`, slug: `test-${label}-${suffix}` },
  });
  createdOrgIds.push(organization.id);

  const user = await db.user.create({
    data: {
      email: `tenant-${label}-${suffix}@test.local`,
      name: `کاربر ${label}`,
      passwordHash: "scrypt$16384$8$1$00$00",
    },
  });
  createdUserIds.push(user.id);

  const membership = await db.membership.create({
    data: { organizationId: organization.id, userId: user.id, role: "OWNER" },
  });

  const client = await db.client.create({
    data: { organizationId: organization.id, name: `مشتری ${label}` },
  });

  const project = await db.project.create({
    data: {
      organizationId: organization.id,
      name: `پروژه ${label}`,
      key: `T${label.toUpperCase()}${suffix.slice(0, 3)}`,
      ownerId: user.id,
      clientId: client.id,
      visibility: "ORGANIZATION",
    },
  });

  return { organization, user, membership, client, project };
}

function ctxFor(base: Bootstrap, overrides: Partial<OrgContext> = {}): OrgContext {
  return {
    user: {
      id: base.user.id,
      name: base.user.name,
      email: base.user.email,
      avatarColor: base.user.avatarColor,
      jobTitle: base.user.jobTitle,
      locale: base.user.locale,
      timezone: base.user.timezone,
      theme: base.user.theme,
      createdAt: base.user.createdAt,
    },
    organization: base.organization,
    membership: base.membership,
    role: base.membership.role,
    isClient: base.membership.role === "CLIENT",
    ...overrides,
  };
}

let orgA: Bootstrap;
let orgB: Bootstrap;
let restrictedProject: Project;
let otherClientProject: Project;
let memberCtx: OrgContext;
let clientCtx: OrgContext;

beforeAll(async () => {
  orgA = await bootstrap("a");
  orgB = await bootstrap("b");

  restrictedProject = await db.project.create({
    data: {
      organizationId: orgA.organization.id,
      name: "پروژه محرمانه",
      key: `RES${suffix.slice(0, 3)}`,
      ownerId: orgA.user.id,
      visibility: "RESTRICTED",
    },
  });
  const secondClient = await db.client.create({
    data: { organizationId: orgA.organization.id, name: "مشتری دوم" },
  });
  otherClientProject = await db.project.create({
    data: {
      organizationId: orgA.organization.id,
      name: "پروژه مشتری دیگر",
      key: `OTH${suffix.slice(0, 3)}`,
      ownerId: orgA.user.id,
      clientId: secondClient.id,
      visibility: "ORGANIZATION",
    },
  });

  const plainUser = await db.user.create({
    data: {
      email: `tenant-member-${suffix}@test.local`,
      name: "عضو ساده",
      passwordHash: "scrypt$16384$8$1$00$00",
    },
  });
  createdUserIds.push(plainUser.id);
  const plainMembership = await db.membership.create({
    data: { organizationId: orgA.organization.id, userId: plainUser.id, role: "MEMBER" },
  });
  memberCtx = ctxFor(
    { ...orgA, user: plainUser, membership: plainMembership },
    { role: "MEMBER", isClient: false },
  );

  const portalUser = await db.user.create({
    data: {
      email: `tenant-portal-${suffix}@test.local`,
      name: "کاربر پورتال",
      passwordHash: "scrypt$16384$8$1$00$00",
    },
  });
  createdUserIds.push(portalUser.id);
  const portalMembership = await db.membership.create({
    data: {
      organizationId: orgA.organization.id,
      userId: portalUser.id,
      role: "CLIENT",
      clientId: orgA.client.id,
    },
  });
  clientCtx = ctxFor(
    { ...orgA, user: portalUser, membership: portalMembership },
    { role: "CLIENT", isClient: true },
  );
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

describe("tenant isolation", () => {
  it("loads projects inside the caller organization", async () => {
    await expect(scopedProject(ctxFor(orgA), orgA.project.id)).resolves.toMatchObject({
      id: orgA.project.id,
      organizationId: orgA.organization.id,
    });
  });

  it("denies cross-organization project access by id, even for owners", async () => {
    await expect(scopedProject(ctxFor(orgA), orgB.project.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
      status: 404,
    });
    await expect(scopedProject(ctxFor(orgB), orgA.project.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("hides restricted projects from non-members inside the same organization", async () => {
    await expect(scopedProject(memberCtx, restrictedProject.id)).rejects.toMatchObject({
      code: "AUTHORIZATION_ERROR",
      status: 403,
    });
    await expect(scopedProject(ctxFor(orgA), restrictedProject.id)).resolves.toMatchObject({
      id: restrictedProject.id,
    });
  });

  it("denies cross-organization clients, milestones and files", async () => {
    await expect(scopedClient(ctxFor(orgA), orgB.client.id)).rejects.toMatchObject({ code: "NOT_FOUND" });

    const foreignMilestone = await db.milestone.create({
      data: { projectId: orgB.project.id, name: "مرحله محرمانه" },
    });
    await expect(scopedMilestone(ctxFor(orgA), foreignMilestone.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    const foreignFile = await db.file.create({
      data: {
        organizationId: orgB.organization.id,
        projectId: orgB.project.id,
        uploadedById: orgB.user.id,
        name: "secret.txt",
        mimeType: "text/plain",
        size: 8,
        storageKey: "test/secret.txt",
        clientVisible: true,
      },
    });
    await expect(scopedFile(ctxFor(orgA), foreignFile.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("denies cross-organization tasks and approvals", async () => {
    const status = await db.taskStatus.create({
      data: { projectId: orgB.project.id, name: "برای انجام", category: "TODO" },
    });
    const foreignTask = await db.task.create({
      data: {
        projectId: orgB.project.id,
        title: "وظیفه محرمانه",
        statusId: status.id,
        creatorId: orgB.user.id,
        clientVisible: true,
      },
    });
    await expect(scopedTask(ctxFor(orgA), foreignTask.id)).rejects.toMatchObject({ code: "NOT_FOUND" });

    const foreignApproval = await db.approval.create({
      data: {
        organizationId: orgB.organization.id,
        projectId: orgB.project.id,
        targetType: "PROJECT",
        targetId: orgB.project.id,
        title: "تأیید محرمانه",
        requestedById: orgB.user.id,
        clientId: orgB.client.id,
      },
    });
    await expect(scopedApproval(ctxFor(orgA), foreignApproval.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("scopes clients to their own client record and projects", async () => {
    await expect(scopedProject(clientCtx, orgA.project.id)).resolves.toMatchObject({
      id: orgA.project.id,
    });
    await expect(scopedProject(clientCtx, otherClientProject.id)).rejects.toMatchObject({
      code: "AUTHORIZATION_ERROR",
    });
    await expect(scopedProject(clientCtx, orgB.project.id)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(scopedProject(ctxFor(orgA), otherClientProject.id)).resolves.toMatchObject({
      id: otherClientProject.id,
    });
  });

  it("hides non-client-visible work from portal users", async () => {
    const status = await db.taskStatus.create({
      data: { projectId: orgA.project.id, name: "در حال انجام", category: "IN_PROGRESS" },
    });
    const internalTask = await db.task.create({
      data: {
        projectId: orgA.project.id,
        title: "یادداشت داخلی",
        statusId: status.id,
        creatorId: orgA.user.id,
        clientVisible: false,
      },
    });
    const visibleTask = await db.task.create({
      data: {
        projectId: orgA.project.id,
        title: "تحویل قابل مشاهده",
        statusId: status.id,
        creatorId: orgA.user.id,
        clientVisible: true,
      },
    });

    await expect(scopedTask(clientCtx, internalTask.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(scopedTask(clientCtx, visibleTask.id)).resolves.toMatchObject({
      task: expect.objectContaining({ id: visibleTask.id }),
    });
  });
});
