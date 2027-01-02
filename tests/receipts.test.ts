import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as expense from "@/app/api/trips/[tripId]/expenses/[expenseId]/route";
import * as receipt from "@/app/api/trips/[tripId]/expenses/[expenseId]/receipts/[receiptId]/route";
import { db } from "@/lib/db";
import { cleanJpeg } from "@/lib/jpeg";
import { MAX_RECEIPT_BYTES } from "@/lib/options";
import { MONTHLY_UPLOADS } from "@/lib/receipts";
import { body, newMember, Phone, read, takeTurnsWithPhotos, tripWithTwoPhones } from "./helpers";

// Stands in for the real storage, which tests never call.
const store = vi.hoisted(() => ({ files: new Map<string, Uint8Array>(), down: false, access: new Set<string>() }));
vi.mock("@vercel/blob", () => ({
  put: async (path: string, file: Blob, options: { access: string }) => {
    if (store.down) throw new Error("down");
    store.access.add(options.access);
    store.files.set(path, new Uint8Array(await file.arrayBuffer()));
  },
  get: async (path: string) => (store.files.has(path) ? { stream: new Blob([store.files.get(path)! as BlobPart]).stream() } : null),
  del: async (paths: string | string[]) => {
    if (store.down) throw new Error("down");
    for (const path of [paths].flat()) store.files.delete(path);
  },
}));

takeTurnsWithPhotos();

const PHOTO = new Uint8Array(readFileSync("tests/samples/photo.jpg"));
const stored = (id: string) => store.files.has(`receipts/${id}.jpg`);

beforeEach(() => {
  vi.stubEnv("BLOB_STORE_ID", "store_test");
  store.down = false;
});

type Where = { tripId: string; expenseId: string; receiptId: string };
async function send(phone: Phone, where: Where, photo: Uint8Array = PHOTO, headers: Record<string, string> = {}) {
  const req = new NextRequest("http://test.local/", { method: "PUT", body: photo as BodyInit, headers: { cookie: phone.cookie, ...headers } });
  return (await receipt.PUT(req, { params: Promise.resolve(where) })).status;
}
const open = (phone: Phone, where: Where) =>
  receipt.GET(new NextRequest("http://test.local/", { headers: { cookie: phone.cookie } }), { params: Promise.resolve(where) });
const seenBy = async (phone: Phone, tripId: string) => (await read(phone, tripId)).receipts.byExpense;

/** Bo's expense, in the Chen family, with one receipt. */
async function withReceipt(change: object = {}) {
  const made = await tripWithTwoPhones();
  const spent = body(made.chen, change);
  expect((await made.bo.call(expenses.POST, { tripId: made.tripId }, spent)).status).toBe(201);
  const where = { tripId: made.tripId, expenseId: spent.id, receiptId: randomUUID() };
  expect(await send(made.bo, where)).toBe(201);
  return { ...made, spent, where };
}

test("every family can open a receipt on a shared expense, and nobody outside the trip can", async () => {
  const { admin, bo, tripId, where } = await withReceipt();
  for (const phone of [admin, bo]) {
    expect(await seenBy(phone, tripId)).toEqual({ [where.expenseId]: [where.receiptId] });
    const res = await open(phone, where);
    expect([res.status, res.headers.get("content-type"), res.headers.get("cache-control")]).toEqual([200, "image/jpeg", "private, no-store"]);
    expect(cleanJpeg(new Uint8Array(await res.arrayBuffer()))).not.toBeNull();
  }
  expect([...store.access]).toEqual(["private"]);

  const outsider = await newMember();
  expect((await open(outsider, where)).status).toBe(404);
  expect((await open(new Phone(), where)).status).toBe(401);
  // Nor through a trip or an expense of their own.
  const other = await withReceipt();
  expect((await open(other.bo, { ...where, tripId: other.tripId })).status).toBe(404);
  expect((await open(other.bo, { ...other.where, receiptId: where.receiptId })).status).toBe(404);
  expect(await send(outsider, { ...where, receiptId: randomUUID() })).toBe(404);
  expect(await send(other.bo, { ...other.where, receiptId: where.receiptId })).toBe(409);
});

test("another family, the organiser included, can't open, list, add or remove a personal receipt", async () => {
  const { admin, bo, tripId, where, spent } = await withReceipt({ personal: true });
  expect((await open(bo, where)).status).toBe(200);
  expect(await seenBy(admin, tripId)).toEqual({});
  expect((await open(admin, where)).status).toBe(404);
  expect(await send(admin, { ...where, receiptId: randomUUID() })).toBe(404);
  expect((await admin.call(receipt.DELETE, where)).status).toBe(404);

  // The photos follow an expense that is made shared, and back.
  const moved = { tripId, expenseId: spent.id };
  expect((await bo.call(expense.PATCH, moved, { ...spent, personal: false })).status).toBe(200);
  expect((await open(admin, where)).status).toBe(200);
  expect((await bo.call(expense.PATCH, moved, spent)).status).toBe(200);
  expect((await open(admin, where)).status).toBe(404);
  expect((await open(bo, where)).status).toBe(200);
});

test("only someone who can edit the expense can add or remove its photos, up to 3", async () => {
  const { admin, bo, tripId, lopez, where } = await withReceipt();
  const anas = body(lopez);
  await admin.call(expenses.POST, { tripId }, anas);
  expect(await send(bo, { tripId, expenseId: anas.id, receiptId: randomUUID() })).toBe(403);
  // A second try of the same photo doesn't make two, and the organiser can edit every shared expense.
  expect(await send(bo, where)).toBe(201);
  expect(await send(bo, { ...where, receiptId: randomUUID() })).toBe(201);
  expect(await send(admin, { ...where, receiptId: randomUUID() })).toBe(201);
  expect(await send(bo, { ...where, receiptId: randomUUID() })).toBe(409);
  expect((await seenBy(bo, tripId))[where.expenseId]).toHaveLength(3);

  expect((await bo.call(receipt.DELETE, where)).status).toBe(200);
  expect(stored(where.receiptId)).toBe(false);
  expect((await open(bo, where)).status).toBe(404);
  expect((await seenBy(bo, tripId))[where.expenseId]).toHaveLength(2);
  expect(await send(bo, { ...where, receiptId: randomUUID() })).toBe(201);
});

test("deleting an expense deletes its photos, even if the storage is down at the time", async () => {
  const one = await withReceipt();
  expect((await one.bo.call(expense.DELETE, one.where)).status).toBe(200);
  expect(stored(one.where.receiptId)).toBe(false);

  const two = await withReceipt({ personal: true });
  store.down = true;
  expect((await two.bo.call(expense.DELETE, two.where)).status).toBe(200);
  expect((await open(two.bo, two.where)).status).toBe(404);
  store.down = false;
  // The next photo or expense that is deleted, on any trip, clears it.
  const three = await withReceipt();
  await three.bo.call(receipt.DELETE, three.where);
  expect(stored(two.where.receiptId)).toBe(false);
});

test("only real photos of a sensible size are accepted, without their hidden details", async () => {
  const { bo, where } = await withReceipt();
  const next = () => ({ ...where, receiptId: randomUUID() });
  const words = (text: string) => new Uint8Array(Buffer.from(text));
  const joined = (...parts: Uint8Array[]) => new Uint8Array(Buffer.concat(parts));
  for (const wrong of [words("<script>alert(1)</script>"), words("%PDF-1.4"), new Uint8Array(0), PHOTO.slice(0, 200), joined(PHOTO.slice(0, 2), words("<html>"))]) {
    expect(await send(bo, next(), wrong, { "content-type": "image/jpeg" })).toBe(415);
  }
  expect(await send(bo, next(), new Uint8Array(MAX_RECEIPT_BYTES + 1))).toBe(413);
  expect(await send(bo, next(), PHOTO, { "sec-fetch-site": "cross-site" })).toBe(403);

  const text = words("Exif\0\0GPS 37.8S 144.9E");
  const located = joined(PHOTO.slice(0, 2), new Uint8Array([0xff, 0xe1, 0, text.length + 2]), text, PHOTO.slice(2), words("GPS again"));
  const at = next();
  expect(await send(bo, at, located)).toBe(201);
  const kept = Buffer.from(await (await open(bo, at)).arrayBuffer());
  expect(kept.includes("GPS")).toBe(false);
  expect(kept.equals(Buffer.from(cleanJpeg(PHOTO)!))).toBe(true);
});

test("a failed upload leaves the expense saved, shows no photo, and can be tried again", async () => {
  const { bo, tripId, where } = await withReceipt();
  const at = { ...where, receiptId: randomUUID() };
  store.down = true;
  expect(await send(bo, at)).toBe(502);
  expect((await seenBy(bo, tripId))[where.expenseId]).toEqual([where.receiptId]);
  expect((await open(bo, at)).status).toBe(404);
  store.down = false;
  expect(await send(bo, at)).toBe(201);
  expect((await seenBy(bo, tripId))[where.expenseId]).toEqual([where.receiptId, at.receiptId]);
});

test("a completed trip's photos can be seen but not changed, and without storage the button is off", async () => {
  const { admin, bo, tripId, where } = await withReceipt();
  expect((await admin.call(complete.POST, { tripId }, { complete: true, evenIfUnsettled: true })).status).toBe(200);
  expect((await open(bo, where)).status).toBe(200);
  expect(await send(bo, { ...where, receiptId: randomUUID() })).toBe(409);
  expect((await bo.call(receipt.DELETE, where)).status).toBe(409);

  const other = await withReceipt();
  expect((await read(other.bo, other.tripId)).receipts.on).toBe(true);
  vi.stubEnv("BLOB_STORE_ID", "");
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  expect((await read(other.bo, other.tripId)).receipts.on).toBe(false);
  expect(await send(other.bo, { ...other.where, receiptId: randomUUID() })).toBe(503);
});

test("uploads stop before the free limit, so saved photos keep working", async () => {
  const { bo, where } = await withReceipt();
  const filler = `insert into receipts (id, trip_id, expense_id, added_by, bytes, removed_at, gone_at)
    select gen_random_uuid(), trip_id, gen_random_uuid(), added_by, 1, now(), now() from receipts, generate_series(1, $2::int) where id = $1`;
  await db.query(filler, [where.receiptId, MONTHLY_UPLOADS]);
  expect(await send(bo, { ...where, receiptId: randomUUID() })).toBe(507);
  expect((await open(bo, where)).status).toBe(200);
  await db.query("update receipts set created_at = now() - interval '31 days' where gone_at is not null and bytes = 1");
  expect(await send(bo, { ...where, receiptId: randomUUID() })).toBe(201);
});
