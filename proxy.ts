import { NextResponse, type NextRequest } from "next/server";

/**
 * The website is at "/". Someone this device remembers goes straight to their trips, as they did before there was a
 * website, also from an old home screen icon. Links from our own pages are left alone, so the website can still be read.
 * This only chooses a page: the server checks who is asking everywhere else.
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.has("hollyassist_key") || req.headers.get("sec-fetch-site") === "same-origin") return NextResponse.next();
  return NextResponse.redirect(new URL("/trips", req.url));
}

export const config = { matcher: "/" };
