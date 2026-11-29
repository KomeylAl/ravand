import "server-only";
import { Prisma, type OAuthProvider } from "@prisma/client";
import { pickAvatarColor } from "@/lib/avatars";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import type { OAuthIdentity } from "@/server/auth/oauth";
import type { OAuthProviderId } from "@/lib/oauth";
import { audit } from "./activity";

const PROVIDER_ENUM: Record<OAuthProviderId, OAuthProvider> = {
  google: "GOOGLE",
  github: "GITHUB",
};

type AccountLink = { provider: OAuthProvider; providerAccountId: string; email: string };
type RequestMeta = { ip?: string; userAgent?: string };

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function linkAccount(userId: string, link: AccountLink): Promise<string> {
  try {
    await db.oAuthAccount.create({ data: { userId, ...link } });
    return userId;
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const account = await db.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: link.provider,
          providerAccountId: link.providerAccountId,
        },
      },
      select: { userId: true },
    });
    if (!account) throw error;
    return account.userId;
  }
}

async function recordSignIn(userId: string, provider: OAuthProviderId, created: boolean, meta?: RequestMeta) {
  logger.info("auth.oauth.login", { userId, provider, created });
  await audit({
    actorId: userId,
    action: created ? "auth.register" : "auth.login",
    entityType: "user",
    entityId: userId,
    metadata: { method: "oauth", provider },
    ip: meta?.ip,
    userAgent: meta?.userAgent,
  });
}

/**
 * Resolves a verified provider identity to a local user. An existing account
 * with the same email is linked instead of duplicated; a new user is created
 * without an organization and completes onboarding afterwards.
 */
export async function signInWithOAuthIdentity(
  identity: OAuthIdentity,
  meta?: RequestMeta,
): Promise<{ userId: string; created: boolean }> {
  const provider = PROVIDER_ENUM[identity.provider];
  const link: AccountLink = {
    provider,
    providerAccountId: identity.providerAccountId,
    email: identity.email,
  };

  const linked = await db.oAuthAccount.findUnique({
    where: {
      provider_providerAccountId: {
        provider,
        providerAccountId: identity.providerAccountId,
      },
    },
    select: { userId: true },
  });
  if (linked) {
    await db.user.update({ where: { id: linked.userId }, data: { lastLoginAt: new Date() } });
    await recordSignIn(linked.userId, identity.provider, false, meta);
    return { userId: linked.userId, created: false };
  }

  const existing = await db.user.findUnique({
    where: { email: identity.email },
    select: { id: true },
  });
  if (existing) {
    const userId = await linkAccount(existing.id, link);
    await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
    await recordSignIn(userId, identity.provider, false, meta);
    return { userId, created: false };
  }

  try {
    const user = await db.user.create({
      data: {
        email: identity.email,
        name: identity.name,
        avatarColor: pickAvatarColor(),
        lastLoginAt: new Date(),
        oauthAccounts: { create: link },
      },
      select: { id: true },
    });
    await recordSignIn(user.id, identity.provider, true, meta);
    return { userId: user.id, created: true };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;

    const racedAccount = await db.oAuthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider,
          providerAccountId: identity.providerAccountId,
        },
      },
      select: { userId: true },
    });
    if (racedAccount) {
      await db.user.update({ where: { id: racedAccount.userId }, data: { lastLoginAt: new Date() } });
      await recordSignIn(racedAccount.userId, identity.provider, false, meta);
      return { userId: racedAccount.userId, created: false };
    }

    const racedUser = await db.user.findUnique({
      where: { email: identity.email },
      select: { id: true },
    });
    if (!racedUser) throw error;
    const userId = await linkAccount(racedUser.id, link);
    await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
    await recordSignIn(userId, identity.provider, false, meta);
    return { userId, created: false };
  }
}