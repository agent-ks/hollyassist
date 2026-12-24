import { NextRequest, type NextResponse } from "next/server";
import * as invites from "@/app/api/invites/[code]/route";
import * as trips from "@/app/api/trips/route";
import * as families from "@/app/api/trips/[tripId]/families/route";
import * as trip from "@/app/api/trips/[tripId]/route";

/** One phone: keeps its own cookie, like a browser. */
export class Phone {
  cookie = "";
  async call(
    handler: (req: NextRequest, ctx: { params: Promise<any> }) => Promise<NextResponse>,
    params: Record<string, string> = {},
    body?: unknown,
  ) {
    const req = new NextRequest("http://test.local/", {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: this.cookie ? { cookie: this.cookie } : {},
    });
    const res = await handler(req, { params: Promise.resolve(params) });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    return { status: res.status, setCookie: set, data: await res.json() };
  }
}

export const NEW_TRIP = {
  name: "Lake house", startDate: "2027-01-03", endDate: "2027-01-10", memberName: "Ana", familyName: "Lopez",
};

export async function tripWithTwoFamilies() {
  const admin = new Phone();
  const { tripId } = (await admin.call(trips.POST, {}, NEW_TRIP)).data;
  const added = await admin.call(families.POST, { tripId }, { name: "Chen", adults: 1, children: 2 });
  const { data } = await admin.call(trip.GET, { tripId });
  return { admin, tripId, chen: added.data.familyId as string, code: data.inviteCode as string, lopez: data.families[0].id as string };
}

/** A trip whose second family, Chen, has one member: Bo. */
export async function tripWithTwoPhones() {
  const made = await tripWithTwoFamilies();
  const bo = new Phone();
  await bo.call(invites.POST, { code: made.code }, { name: "Bo", familyId: made.chen });
  return { ...made, bo };
}
