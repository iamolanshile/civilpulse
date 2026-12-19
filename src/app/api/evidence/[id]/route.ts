import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

interface EvidenceRow {
  id: number;
  report_id: number;
  reporter_id: number;
  kind: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  data: Buffer;
}

function safeHeaderName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "evidence";
}

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: idParam } = await ctx.params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) return new Response("Not found", { status: 404 });

  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const row = getDb()
    .prepare(
      `SELECT e.id, e.report_id, r.reporter_id, e.kind, e.original_name, e.mime_type, e.size_bytes, e.data
       FROM evidence e JOIN reports r ON r.id = e.report_id WHERE e.id = ?`,
    )
    .get(id) as EvidenceRow | undefined;

  if (!row) return new Response("Not found", { status: 404 });
  const allowed = user.role === "official" || row.reporter_id === user.id;
  if (!allowed) return new Response("Forbidden", { status: 403 });

  const body = new Uint8Array(row.data);
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": row.mime_type,
      "Content-Length": String(body.byteLength),
      "Content-Disposition": `inline; filename="${safeHeaderName(row.original_name)}"`,
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
