import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isOAuthProvider, sanitizeNextPath } from "@/lib/oauth";
import { generateSecureToken } from "@/server/auth/password";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_PATH,
  OAUTH_STATE_TTL_SECONDS,
  buildAuthorizeUrl,
  encodeOAuthState,
  getAppBaseUrl,
  isOAuthConfigured,
  oauthErrorRedirect,
} from "@/server/auth/oauth";

export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const baseUrl = getAppBaseUrl(request.url);

  if (!isOAuthProvider(provider)) {
    return NextResponse.redirect(oauthErrorRedirect(baseUrl, "provider"));
  }
  if (!isOAuthConfigured(provider)) {
    return NextResponse.redirect(oauthErrorRedirect(baseUrl, "not_configured"));
  }

  const searchParams = new URL(request.url).searchParams;
  const inviteParam = searchParams.get("invite")?.trim() ?? "";
  const invite = inviteParam.length > 0 && inviteParam.length <= 256 ? inviteParam : undefined;
  const state = generateSecureToken(24);

  const response = NextResponse.redirect(buildAuthorizeUrl(provider, baseUrl, state));
  response.cookies.set(
    OAUTH_STATE_COOKIE,
    encodeOAuthState({
      state,
      provider,
      next: sanitizeNextPath(searchParams.get("next")),
      invite,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: OAUTH_STATE_PATH,
      maxAge: OAUTH_STATE_TTL_SECONDS,
    },
  );
  return response;
}