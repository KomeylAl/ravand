import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { isOAuthProvider, type OAuthErrorCode } from "@/lib/oauth";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_PATH,
  OAuthFlowError,
  decodeOAuthState,
  exchangeCodeForIdentity,
  getAppBaseUrl,
  isOAuthConfigured,
  oauthErrorRedirect,
} from "@/server/auth/oauth";
import { createSession } from "@/server/auth/session";
import { acceptInvitation, findInvitationByToken } from "@/server/services/organizations";
import { signInWithOAuthIdentity } from "@/server/services/oauth";

function requestMeta(request: Request) {
  return {
    ip:
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "unknown",
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
}

function clearStateCookie(response: NextResponse) {
  response.cookies.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: OAUTH_STATE_PATH,
    maxAge: 0,
  });
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const baseUrl = getAppBaseUrl(request.url);
  const url = new URL(request.url);

  const fail = (code: OAuthErrorCode) => {
    const response = NextResponse.redirect(oauthErrorRedirect(baseUrl, code));
    clearStateCookie(response);
    return response;
  };

  if (!isOAuthProvider(provider)) return fail("provider");
  if (!isOAuthConfigured(provider)) return fail("not_configured");

  const providerError = url.searchParams.get("error");
  if (providerError) {
    return fail(providerError === "access_denied" ? "cancelled" : "provider");
  }

  const store = await cookies();
  const payload = decodeOAuthState(store.get(OAUTH_STATE_COOKIE)?.value);
  const state = url.searchParams.get("state");
  if (!payload || payload.provider !== provider || !state || payload.state !== state) {
    return fail("state");
  }

  const code = url.searchParams.get("code");
  if (!code) return fail("provider");

  try {
    const identity = await exchangeCodeForIdentity(provider, code, baseUrl);
    const meta = requestMeta(request);
    const { userId } = await signInWithOAuthIdentity(identity, meta);
    await createSession(userId, meta);

    let target = payload.next;

    if (payload.invite) {
      const invite = await findInvitationByToken(payload.invite);
      if (invite && !invite.expiredReason && invite.email.toLowerCase() === identity.email) {
        target = "/dashboard";
        try {
          await acceptInvitation(userId, identity.email, payload.invite);
        } catch (error) {
          logger.warn("auth.oauth.invite.failed", { error });
          target = `/invite/${encodeURIComponent(payload.invite)}`;
        }
      } else {
        target = `/invite/${encodeURIComponent(payload.invite)}`;
      }
    }

    if (!target) {
      const membership = await db.membership.findFirst({
        where: { userId, status: "ACTIVE" },
        select: { id: true },
      });
      target = membership ? "/dashboard" : "/onboarding";
    }

    const response = NextResponse.redirect(new URL(target, baseUrl));
    clearStateCookie(response);
    return response;
  } catch (error) {
    if (error instanceof OAuthFlowError) return fail(error.code);
    logger.error("auth.oauth.callback.failed", { error });
    return fail("provider");
  }
}