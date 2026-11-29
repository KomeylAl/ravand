import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { signInWithOAuthIdentity } from "@/server/services/oauth";

const suffix = randomUUID().slice(0, 8);
const createdUserIds: string[] = [];

afterAll(async () => {
  try {
    if (createdUserIds.length > 0) {
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
  } finally {
    await db.$disconnect();
  }
});

describe("OAuth identity resolution", () => {
  it("creates a passwordless user and links the provider account", async () => {
    const email = `oauth-new-${suffix}@test.local`;
    const providerAccountId = `google-${suffix}`;

    const result = await signInWithOAuthIdentity({
      provider: "google",
      providerAccountId,
      email,
      name: "کاربر گوگل",
    });
    createdUserIds.push(result.userId);

    expect(result.created).toBe(true);
    const user = await db.user.findUnique({
      where: { id: result.userId },
      include: { oauthAccounts: true },
    });
    expect(user?.email).toBe(email);
    expect(user?.passwordHash).toBeNull();
    expect(user?.oauthAccounts).toHaveLength(1);
    expect(user?.oauthAccounts[0]).toMatchObject({
      provider: "GOOGLE",
      providerAccountId,
      email,
    });
  });

  it("reuses the linked account even if the provider email changes", async () => {
    const email = `oauth-repeat-${suffix}@test.local`;
    const providerAccountId = `google-repeat-${suffix}`;

    const first = await signInWithOAuthIdentity({
      provider: "google",
      providerAccountId,
      email,
      name: "کاربر تکرار",
    });
    createdUserIds.push(first.userId);

    const second = await signInWithOAuthIdentity({
      provider: "google",
      providerAccountId,
      email: `renamed-${suffix}@test.local`,
      name: "نام تازه",
    });

    expect(second).toEqual({ userId: first.userId, created: false });
    await expect(db.user.count({ where: { email: `renamed-${suffix}@test.local` } })).resolves.toBe(0);
  });

  it("links a new provider to an existing email/password account", async () => {
    const existing = await db.user.create({
      data: {
        email: `oauth-existing-${suffix}@test.local`,
        name: "کاربر موجود",
        passwordHash: "scrypt$16384$8$1$00$00",
      },
    });
    createdUserIds.push(existing.id);

    const result = await signInWithOAuthIdentity({
      provider: "github",
      providerAccountId: `github-${suffix}`,
      email: existing.email,
      name: "کاربر گیت‌هاب",
    });

    expect(result).toEqual({ userId: existing.id, created: false });
    const updated = await db.user.findUnique({
      where: { id: existing.id },
      include: { oauthAccounts: true },
    });
    expect(updated?.passwordHash).toBe("scrypt$16384$8$1$00$00");
    expect(updated?.name).toBe("کاربر موجود");
    expect(updated?.oauthAccounts).toHaveLength(1);
    expect(updated?.oauthAccounts[0].provider).toBe("GITHUB");
  });
});