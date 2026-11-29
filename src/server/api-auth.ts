import "server-only";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sha256 } from "@/server/auth/password";

type ApiAuthResult =
  | { ok: true; apiKeyId: string; organizationId: string; scopes: string[] }
  | { ok: false; response: NextResponse };

const unauthorized = (message: string) =>
  NextResponse.json(
    { error: { code: "UNAUTHORIZED", message } },
    { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="ravand"' } },
  );

/**
 * Validates a `Bearer atf_...` token against its SHA-256 hash.
 * Organization identity comes exclusively from the stored key, never the request.
 */
export async function authenticateApiRequest(request: Request): Promise<ApiAuthResult> {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token || !token.startsWith("atf_")) {
    return { ok: false, response: unauthorized("کلید API نامعتبر است.") };
  }

  const key = await db.apiKey.findUnique({
    where: { keyHash: sha256(token) },
    select: { id: true, organizationId: true, scopes: true, revokedAt: true },
  });
  if (!key || key.revokedAt) {
    return { ok: false, response: unauthorized("کلید API نامعتبر یا لغو شده است.") };
  }
  if (!key.scopes.includes("read")) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: { code: "FORBIDDEN", message: "این کلید اجازه خواندن داده را ندارد." } },
        { status: 403 },
      ),
    };
  }

  await db.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } });

  return {
    ok: true,
    apiKeyId: key.id,
    organizationId: key.organizationId,
    scopes: key.scopes,
  };
}

export function badRequest(message: string) {
  return NextResponse.json({ error: { code: "VALIDATION_ERROR", message } }, { status: 422 });
}
