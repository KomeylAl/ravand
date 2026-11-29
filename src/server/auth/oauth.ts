import "server-only";
import { logger } from "@/lib/logger";
import {
  isOAuthProvider,
  normalizeEmail,
  pickVerifiedGitHubEmail,
  sanitizeNextPath,
  type OAuthErrorCode,
  type OAuthProviderFlags,
  type OAuthProviderId,
} from "@/lib/oauth";

export const OAUTH_STATE_COOKIE = "atrina_oauth_state";
export const OAUTH_STATE_PATH = "/api/auth/oauth";
export const OAUTH_STATE_TTL_SECONDS = 60 * 10;

export interface OAuthIdentity {
  provider: OAuthProviderId;
  providerAccountId: string;
  email: string;
  name: string;
}

export class OAuthFlowError extends Error {
  readonly code: OAuthErrorCode;

  constructor(code: OAuthErrorCode) {
    super(`oauth flow failed: ${code}`);
    this.name = "OAuthFlowError";
    this.code = code;
  }
}

export interface OAuthStatePayload {
  state: string;
  provider: OAuthProviderId;
  next?: string;
  invite?: string;
}

const CLIENT_ENV: Record<OAuthProviderId, { id: string; secret: string }> = {
  google: { id: "GOOGLE_CLIENT_ID", secret: "GOOGLE_CLIENT_SECRET" },
  github: { id: "GITHUB_CLIENT_ID", secret: "GITHUB_CLIENT_SECRET" },
};

function credentials(provider: OAuthProviderId): { clientId: string; clientSecret: string } | null {
  const env = CLIENT_ENV[provider];
  const clientId = process.env[env.id]?.trim();
  const clientSecret = process.env[env.secret]?.trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

export function isOAuthConfigured(provider: OAuthProviderId): boolean {
  return credentials(provider) !== null;
}

export function enabledOAuthProviders(): OAuthProviderId[] {
  return (Object.keys(CLIENT_ENV) as OAuthProviderId[]).filter(isOAuthConfigured);
}

export function oauthProviderFlags(): OAuthProviderFlags {
  return { google: isOAuthConfigured("google"), github: isOAuthConfigured("github") };
}

/**
 * OAuth callbacks must use the public origin. APP_URL is required behind a
 * proxy; in local development the request origin is trustworthy.
 */
export function getAppBaseUrl(requestUrl: string): string {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured && /^https?:\/\//i.test(configured)) return configured;
  return new URL(requestUrl).origin;
}

export function oauthCallbackUrl(provider: OAuthProviderId, baseUrl: string): string {
  return `${baseUrl}${OAUTH_STATE_PATH}/${provider}/callback`;
}

export function oauthErrorRedirect(baseUrl: string, code: OAuthErrorCode): URL {
  const url = new URL("/login", baseUrl);
  url.searchParams.set("oauth", code);
  return url;
}

export function buildAuthorizeUrl(provider: OAuthProviderId, baseUrl: string, state: string): URL {
  const creds = credentials(provider);
  if (!creds) throw new OAuthFlowError("not_configured");
  const redirectUri = oauthCallbackUrl(provider, baseUrl);

  if (provider === "google") {
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.searchParams.set("client_id", creds.clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email profile");
    url.searchParams.set("state", state);
    url.searchParams.set("prompt", "select_account");
    return url;
  }

  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", creds.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", "read:user user:email");
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "true");
  return url;
}

export function encodeOAuthState(payload: OAuthStatePayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeOAuthState(value: string | null | undefined): OAuthStatePayload | null {
  if (!value || value.length > 2048) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<OAuthStatePayload>;
    if (typeof parsed.state !== "string" || parsed.state.length < 16) return null;
    if (!isOAuthProvider(parsed.provider)) return null;
    const next = sanitizeNextPath(typeof parsed.next === "string" ? parsed.next : undefined);
    const invite =
      typeof parsed.invite === "string" && parsed.invite.length > 0 && parsed.invite.length <= 256
        ? parsed.invite
        : undefined;
    return {
      state: parsed.state,
      provider: parsed.provider,
      ...(next ? { next } : {}),
      ...(invite ? { invite } : {}),
    };
  } catch {
    return null;
  }
}

async function fetchProviderJson(url: string, init: RequestInit): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  } catch (error) {
    logger.warn("oauth.provider_unreachable", { error });
    throw new OAuthFlowError("provider");
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch {
    logger.warn("oauth.provider_invalid_json", { status: response.status });
    throw new OAuthFlowError("provider");
  }

  if (!response.ok || typeof data !== "object" || data === null || Array.isArray(data)) {
    logger.warn("oauth.provider_rejected", { status: response.status });
    throw new OAuthFlowError("provider");
  }
  return data as Record<string, unknown>;
}

function displayName(candidate: unknown, fallback: string): string {
  const value = typeof candidate === "string" ? candidate.trim() : "";
  return (value || fallback).slice(0, 80);
}

async function googleIdentity(code: string, redirectUri: string): Promise<OAuthIdentity> {
  const creds = credentials("google");
  if (!creds) throw new OAuthFlowError("not_configured");

  const token = await fetchProviderJson("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      code,
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  const accessToken = typeof token.access_token === "string" ? token.access_token : null;
  if (typeof token.error === "string" || !accessToken) throw new OAuthFlowError("provider");

  const profile = await fetchProviderJson("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
  });

  const providerAccountId = typeof profile.sub === "string" ? profile.sub : null;
  const email = normalizeEmail(typeof profile.email === "string" ? profile.email : null);
  if (!providerAccountId) throw new OAuthFlowError("provider");
  if (!email || profile.email_verified !== true) throw new OAuthFlowError("email");

  return {
    provider: "google",
    providerAccountId,
    email,
    name: displayName(profile.name, email.split("@")[0]),
  };
}

async function githubIdentity(code: string, redirectUri: string): Promise<OAuthIdentity> {
  const creds = credentials("github");
  if (!creds) throw new OAuthFlowError("not_configured");

  const token = await fetchProviderJson("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      code,
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      redirect_uri: redirectUri,
    }),
  });
  const accessToken = typeof token.access_token === "string" ? token.access_token : null;
  if (typeof token.error === "string" || !accessToken) throw new OAuthFlowError("provider");

  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "Ravand",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const profile = await fetchProviderJson("https://api.github.com/user", { headers });
  const providerAccountId =
    typeof profile.id === "number" || typeof profile.id === "string" ? String(profile.id) : null;
  if (!providerAccountId) throw new OAuthFlowError("provider");

  let emails: unknown;
  try {
    const response = await fetch("https://api.github.com/user/emails", {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("emails request failed");
    emails = await response.json();
  } catch (error) {
    logger.warn("oauth.github_emails_unavailable", { error });
    throw new OAuthFlowError("email");
  }

  const email = pickVerifiedGitHubEmail(emails);
  if (!email) throw new OAuthFlowError("email");

  return {
    provider: "github",
    providerAccountId,
    email,
    name: displayName(profile.name ?? profile.login, email.split("@")[0]),
  };
}

export async function exchangeCodeForIdentity(
  provider: OAuthProviderId,
  code: string,
  baseUrl: string,
): Promise<OAuthIdentity> {
  const redirectUri = oauthCallbackUrl(provider, baseUrl);
  return provider === "google" ? googleIdentity(code, redirectUri) : githubIdentity(code, redirectUri);
}