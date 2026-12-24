import type { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { loadReport } from "@/lib/expenses";
import { json, route } from "@/lib/http";
import { requireId } from "@/lib/session";
import { requireSuperAdmin } from "@/lib/super-admin";

/** One trip's reports, read only (S3). */
export const GET = route(
  async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
    requireSuperAdmin(req);
    return json(await loadReport(db, requireId((await params).tripId, "That trip doesn’t exist.")));
  },
);
