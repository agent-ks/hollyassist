import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { json, route } from "@/lib/http";
import { requireMember } from "@/lib/session";
import { loadSummary, summaryFileName, summaryOf } from "@/lib/summary";
import { summaryPdf } from "@/lib/summary-pdf";
import { date } from "@/lib/validate";

/**
 * The trip summary, to show on the screen or "as=pdf". "on" is today where the member is. Only "for=family" has the private
 * costs of the member's own family.
 */
export const GET = route(async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
  const me = await requireMember(req, (await params).tripId);
  const asked = req.nextUrl.searchParams;
  const on = date(asked.get("on"), "summary");
  const summary = summaryOf(await loadSummary(db, me, asked.get("for") === "family"), on);
  if (asked.get("as") !== "pdf") return json(summary);
  return new NextResponse(new Uint8Array(await summaryPdf(summary)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(summaryFileName(summary))}`,
      "Cache-Control": "private, no-store",
    },
  });
});
