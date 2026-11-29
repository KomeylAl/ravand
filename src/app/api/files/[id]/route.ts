import { NextResponse } from "next/server";
import { getOrgContext } from "@/server/auth/context";
import { readFileForDownload } from "@/server/services/files";
import { toActionResult } from "@/lib/errors";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const ctx = await getOrgContext();
    if (!ctx) return NextResponse.json({ error: "ابتدا وارد شوید." }, { status: 401 });
    const { file, data } = await readFileForDownload(ctx, id);
    const inline = /^(image\/|application\/pdf$|text\/plain$)/.test(file.mimeType);
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(file.size),
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const result = toActionResult(error);
    if (!result.ok) {
      const status = result.code === "NOT_FOUND" ? 404 : result.code === "AUTHORIZATION_ERROR" ? 403 : 400;
      return NextResponse.json({ error: result.error }, { status });
    }
    return NextResponse.json({ error: "خطای غیرمنتظره" }, { status: 500 });
  }
}
