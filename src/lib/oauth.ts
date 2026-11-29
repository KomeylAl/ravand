export const OAUTH_PROVIDERS = ["google", "github"] as const;

export type OAuthProviderId = (typeof OAUTH_PROVIDERS)[number];
export type OAuthProviderFlags = Record<OAuthProviderId, boolean>;

export function isOAuthProvider(value: unknown): value is OAuthProviderId {
  return typeof value === "string" && (OAUTH_PROVIDERS as readonly string[]).includes(value);
}

/**
 * Only same-site absolute paths are allowed as post-login destinations.
 * Protocol-relative URLs, backslashes and API routes are rejected.
 */
export function sanitizeNextPath(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const path = value.trim();
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return undefined;
  if (path === "/api" || path.startsWith("/api/")) return undefined;
  if (/[\r\n]/.test(path)) return undefined;
  return path;
}

export function normalizeEmail(value: string | null | undefined): string | null {
  if (!value) return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

type GitHubEmail = { email: string; primary: boolean; verified: boolean };

/** Prefers the primary verified address, then any verified address. */
export function pickVerifiedGitHubEmail(emails: unknown): string | null {
  if (!Array.isArray(emails)) return null;
  const valid = emails.filter(
    (item): item is GitHubEmail =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as { email?: unknown }).email === "string" &&
      (item as { verified?: unknown }).verified === true,
  );
  const picked = valid.find((item) => item.primary) ?? valid[0];
  return picked ? normalizeEmail(picked.email) : null;
}

export type OAuthErrorCode = "not_configured" | "cancelled" | "state" | "email" | "provider";

const OAUTH_ERROR_MESSAGES: Record<OAuthErrorCode, string> = {
  not_configured:
    "ورود با این سرویس هنوز پیکربندی نشده است. با ایمیل و رمز عبور وارد شوید یا با مدیر سیستم تماس بگیرید.",
  cancelled: "ورود با سرویس خارجی لغو شد.",
  state: "نشست ورود منقضی یا نامعتبر شده است. دوباره تلاش کنید.",
  email: "ایمیل تأییدشده‌ای از سرویس خارجی دریافت نشد. تأیید ایمیل حساب خود را بررسی کنید.",
  provider: "ورود با سرویس خارجی انجام نشد. کمی بعد دوباره تلاش کنید.",
};

export function oauthErrorMessage(code: string | null | undefined): string | null {
  if (!code) return null;
  return OAUTH_ERROR_MESSAGES[code as OAuthErrorCode] ?? OAUTH_ERROR_MESSAGES.provider;
}