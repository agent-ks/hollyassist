import { NextResponse, type NextRequest } from "next/server";
import { EXPENSE_GONE, requireExpense } from "@/lib/expenses";
import { AppError, json, route } from "@/lib/http";
import { cleanJpeg } from "@/lib/jpeg";
import { MAX_RECEIPT_BYTES } from "@/lib/options";
import { clearReceipts, readReceipt, removeReceipts, reserveReceipt, storeReceipt } from "@/lib/receipts";
import { requireId, requireMember, type Member } from "@/lib/session";
import { changeTrip } from "@/lib/trips";
import { refuseOtherSites } from "@/lib/validate";

type Context = { params: Promise<{ tripId: string; expenseId: string; receiptId: string }> };
const NO_PHOTO = "That photo isn’t there any more.";

export const maxDuration = 60;

async function open(req: NextRequest, { params }: Context): Promise<{ me: Member; expenseId: string; id: string }> {
  const { tripId, expenseId, receiptId } = await params;
  const me = await requireMember(req, tripId);
  return { me, expenseId: requireId(expenseId, EXPENSE_GONE), id: requireId(receiptId, NO_PHOTO) };
}

/** The photo itself. It has no address of its own, so it can only be seen through this check. */
export const GET = route(async (req: NextRequest, context: Context) => {
  const { me, expenseId, id } = await open(req, context);
  const photo = await readReceipt(me, expenseId, id);
  return new NextResponse(photo, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" } });
});

/** Adds a photo. The app shrinks it first, and sends only the picture. */
export const PUT = route(async (req: NextRequest, context: Context) => {
  const { me, expenseId, id } = await open(req, context);
  refuseOtherSites(req);
  const tooLarge = new AppError(413, "That photo is too large.");
  if (Number(req.headers.get("content-length")) > MAX_RECEIPT_BYTES) throw tooLarge;
  const sent = new Uint8Array(await req.arrayBuffer());
  if (sent.length > MAX_RECEIPT_BYTES) throw tooLarge;
  const photo = cleanJpeg(sent);
  if (!photo) throw new AppError(415, "Only photos can be attached.");
  await changeTrip(me.tripId, async (tx) => {
    await requireExpense(tx, me, expenseId);
    await reserveReceipt(tx, me, expenseId, id, photo.length);
  });
  await storeReceipt(id, photo);
  return json({ ok: true }, 201);
});

export const DELETE = route(async (req: NextRequest, context: Context) => {
  const { me, expenseId, id } = await open(req, context);
  await changeTrip(me.tripId, async (tx) => {
    await requireExpense(tx, me, expenseId);
    await removeReceipts(tx, me, expenseId, id);
  });
  await clearReceipts();
  return json({ ok: true });
});
