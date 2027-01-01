import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { route } from "@/lib/http";
import { requireMember } from "@/lib/session";
import { loadSummary, summaryFileName, summaryOf } from "@/lib/summary";
import { summaryPdf } from "@/lib/summary-pdf";
import { date } from "@/lib/validate";

/** The member's own family's copy, as a PDF. "on" is today where the member is. */
export const GET = route(async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
  const me = await requireMember(req, (await params).tripId);
  const summary = summaryOf(await loadSummary(db, me), date(req.nextUrl.searchParams.get("on"), "summary"));
  return new NextResponse(new Uint8Array(await summaryPdf(summary)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(summaryFileName(summary))}`,
      "Cache-Control": "private, no-store",
    },
  });
});
