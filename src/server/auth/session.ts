import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { sha256, generateSecureToken } from "./password";

export const SESSION_COOKIE = "atrina_session";
export const ACTIVE_ORG_COOKIE = "atrina_org";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;

export type SessionUser = Pick<
  User,
  "id" | "name" | "email" | "avatarColor" | "jobTitle" | "locale" | "timezone" | "theme" | "createdAt"
>;

export async function createSession(userId: string, meta?: { ip?: string; userAgent?: string }) {
  const token = generateSecureToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({
    data: {
      id: sha256(token),
      userId,
      expiresAt,
      ip: meta?.ip,
      userAgent: meta?.userAgent?.slice(0, 400),
    },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
  return token;
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.deleteMany({ where: { id: sha256(token) } });
  }
  store.delete(SESSION_COOKIE);
  store.delete(ACTIVE_ORG_COOKIE);
}

/** Reads the current session from the httpOnly cookie. Cached per request. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: sha256(token) },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarColor: true,
          jobTitle: true,
          locale: true,
          timezone: true,
          theme: true,
          createdAt: true,
        },
      },
    },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  return session.user;
});

export async function setActiveOrgCookie(organizationId: string) {
  const store = await cookies();
  store.set(ACTIVE_ORG_COOKIE, organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function getActiveOrgCookie(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(ACTIVE_ORG_COOKIE)?.value;
}
