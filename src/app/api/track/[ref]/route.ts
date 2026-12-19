import { NextResponse } from "next/server";
import { getTrackedReport } from "@/lib/queries";
import { clientKey, rateLimit, tooMany } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request, ctx: { params: Promise<{ ref: string }> }) {
  const limit = rateLimit(`track:${clientKey(req)}`, 80, 60_000);
  if (!limit.ok) return tooMany(limit.retryAfterSeconds);

  const { ref } = await ctx.params;
  const report = getTrackedReport(ref);
  if (!report) {
    return NextResponse.json(
      { error: "No report was found for that code. Check the code and try again." },
      { status: 404, headers: NO_STORE },
    );
  }
  return NextResponse.json({ report }, { headers: NO_STORE });
}
