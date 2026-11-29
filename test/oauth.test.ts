import { describe, expect, it } from "vitest";
import {
  isOAuthProvider,
  normalizeEmail,
  oauthErrorMessage,
  pickVerifiedGitHubEmail,
  sanitizeNextPath,
} from "@/lib/oauth";

describe("OAuth helpers", () => {
  it("accepts only same-site absolute paths as redirect targets", () => {
    expect(sanitizeNextPath("/projects?status=ACTIVE")).toBe("/projects?status=ACTIVE");
    expect(sanitizeNextPath(" /dashboard ")).toBe("/dashboard");
    expect(sanitizeNextPath("//evil.example")).toBeUndefined();
    expect(sanitizeNextPath("/\\evil.example")).toBeUndefined();
    expect(sanitizeNextPath("https://evil.example")).toBeUndefined();
    expect(sanitizeNextPath("/api/auth/oauth/google")).toBeUndefined();
    expect(sanitizeNextPath(null)).toBeUndefined();
  });

  it("normalizes valid emails and rejects malformed values", () => {
    expect(normalizeEmail("  Sara@Example.COM ")).toBe("sara@example.com");
    expect(normalizeEmail("not-an-email")).toBeNull();
    expect(normalizeEmail(null)).toBeNull();
  });

  it("prefers the primary verified GitHub email", () => {
    expect(
      pickVerifiedGitHubEmail([
        { email: "old@example.com", primary: false, verified: true },
        { email: "new@example.com", primary: true, verified: true },
      ]),
    ).toBe("new@example.com");
  });

  it("falls back to any verified email and ignores unverified ones", () => {
    expect(
      pickVerifiedGitHubEmail([
        { email: "hidden@example.com", primary: true, verified: false },
        { email: "secondary@example.com", primary: false, verified: true },
      ]),
    ).toBe("secondary@example.com");
    expect(
      pickVerifiedGitHubEmail([{ email: "hidden@example.com", primary: true, verified: false }]),
    ).toBeNull();
    expect(pickVerifiedGitHubEmail({})).toBeNull();
  });

  it("recognizes supported providers only", () => {
    expect(isOAuthProvider("google")).toBe(true);
    expect(isOAuthProvider("github")).toBe(true);
    expect(isOAuthProvider("gitlab")).toBe(false);
    expect(isOAuthProvider(undefined)).toBe(false);
  });

  it("maps unknown OAuth errors to a generic message", () => {
    expect(oauthErrorMessage("state")).toContain("نامعتبر");
    expect(oauthErrorMessage("unexpected")).toBeTruthy();
    expect(oauthErrorMessage(undefined)).toBeNull();
  });
});