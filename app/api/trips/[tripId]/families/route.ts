import type { NextRequest } from "next/server";
import { json, route } from "@/lib/http";
import { requireAdmin } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { familyFields, readBody } from "@/lib/validate";

export const POST = route(
  async (req: NextRequest, { params }: { params: Promise<{ tripId: string }> }) => {
    const { tripId } = await params;
    await requireAdmin(req, tripId);
    const family = familyFields(await readBody(req));
    const { rows } = await changeTrip(tripId, (tx) =>
      tx.query<{ id: string }>(
        "insert into families (trip_id, name, adults, children) values ($1, $2, $3, $4) returning id",
        [tripId, family.name, family.adults, family.children],
      ),
    );
    return json({ familyId: rows[0].id }, 201);
  },
);
