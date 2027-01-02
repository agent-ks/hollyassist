import { randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { extractText, getDocumentProxy } from "unpdf";
import { expect, test } from "vitest";
import * as complete from "@/app/api/trips/[tripId]/complete/route";
import * as expenses from "@/app/api/trips/[tripId]/expenses/route";
import * as settlements from "@/app/api/trips/[tripId]/settlements/route";
import * as summary from "@/app/api/trips/[tripId]/summary/route";
import * as trip from "@/app/api/trips/[tripId]/route";
import { db } from "@/lib/db";
import { balanceText } from "@/lib/describe";
import { familyCost, formatAmount } from "@/lib/money";
import { summaryFileName } from "@/lib/summary";
import { SITE_URL } from "@/site/config";
import { body, newMember, Phone, read, tripWithTwoPhones, workedExample } from "./helpers";

async function download(phone: Phone, tripId: string, whose = "family", on = "2027-01-08", as = "pdf") {
  const req = new NextRequest(`http://test.local/?on=${on}&for=${whose}&as=${as}`, { headers: { cookie: phone.cookie } });
  return summary.GET(req, { params: Promise.resolve({ tripId }) });
}
async function textOf(phone: Phone, tripId: string, whose = "family") {
  const res = await download(phone, tripId, whose);
  expect([res.status, res.headers.get("content-type"), res.headers.get("cache-control")]).toEqual([200, "application/pdf", "private, no-store"]);
  const { text, totalPages } = await extractText(await getDocumentProxy(new Uint8Array(await res.arrayBuffer())), { mergePages: true });
  return { text: text.replace(/\s+/g, " "), pages: totalPages };
}
const own = (description: string, amount: number) => ({ id: randomUUID(), amount, description, date: "2027-01-05", personal: true });

test("each family's PDF matches the app's reports, and has only its own personal expenses", async () => {
  const { admin, bo, tripId, A, B } = await workedExample();
  await admin.call(expenses.POST, { tripId }, own("Ana’s massage", 77_11));
  await bo.call(expenses.POST, { tripId }, own("Bo’s surf lesson", 42_33));
  const shared: string[] = [];
  for (const [phone, familyId, mine, theirs] of [
    [admin, A, "Ana’s massage 77.11", /surf|42\.33/], [bo, B, "Bo’s surf lesson 42.33", /massage|77\.11/],
  ] as const) {
    const { text } = await textOf(phone, tripId);
    const money = await read(phone, tripId);
    const name = (id: string) => money.families.find((f) => f.id === id)!.name;
    for (const e of money.expenses) {
      expect(text).toContain(`${e.description} ${formatAmount(e.amount)}`);
      expect(text).toContain(`Shares: ${money.families.filter((f) => e.shares[f.id]).map((f) => `${f.name} ${formatAmount(e.shares[f.id])}`).join(", ")}`);
    }
    for (const t of money.transfers) expect(text).toContain(`${name(t.fromFamilyId)} pays ${name(t.toFamilyId)} ${formatAmount(t.amount)}`);
    for (const p of money.positions) {
      expect(text).toContain(`${name(p.familyId)} ${balanceText(p.balance, 0)} Paid ${formatAmount(p.paid)} · Share ${formatAmount(p.cost)}`);
    }
    expect(text).toContain("Trip total 1,200.00");
    const cost = familyCost(familyId, money.expenses, money.personal);
    expect(text).toContain(`Your share of shared expenses ${formatAmount(cost.shared)} Your personal expenses ${formatAmount(cost.personal)} Your total trip cost ${formatAmount(cost.total)}`);
    expect(text).toContain(mine);
    expect(text).not.toMatch(theirs);
    shared.push(text.split("Who pays whom")[1].split("Your family only")[0].replace(/Page \d of \d/g, ""));
  }
  expect(shared[0]).toBe(shared[1]);

  // The copy for everyone is the same for each family, with nobody's private costs, in the PDF and on the screen.
  const copies = [(await textOf(admin, tripId, "everyone")).text, (await textOf(bo, tripId, "everyone")).text];
  const screens = [await (await download(admin, tripId, "everyone", "2027-01-08", "")).json(), await (await download(bo, tripId, "", "2027-01-08", "")).json()];
  expect(copies[0]).toBe(copies[1]);
  expect(screens[0]).toEqual(screens[1]);
  for (const copy of [copies[0], JSON.stringify(screens[0])]) {
    expect(copy).toContain("Groceries");
    expect(copy).not.toMatch(/massage|surf|77\.11|42\.33|Your /);
  }
  // What is on the screen is what is in the PDF.
  const mine = await (await download(bo, tripId, "family", "2027-01-08", "")).json();
  const pdf = (await textOf(bo, tripId)).text;
  for (const { title, rows } of mine.sections) {
    expect(pdf).toContain(title);
    for (const row of rows) expect(pdf).toContain([row.text, row.amount, ...(row.under ?? [])].filter(Boolean).join(" ").replace(/\s+/g, " "));
  }
});

test("it says it isn't final until everything is settled, and can be downloaded from a completed trip", async () => {
  const { admin, bo, tripId } = await workedExample();
  const warning = "Not final: some payments are outstanding";
  expect((await textOf(bo, tripId)).text).toContain(warning);
  for (const t of (await read(admin, tripId)).transfers) {
    expect((await admin.call(settlements.POST, { tripId }, { ...t, paid: t.amount, date: "2027-01-09" })).status).toBe(201);
  }
  await admin.call(complete.POST, { tripId }, { complete: true });
  const { text } = await textOf(bo, tripId);
  expect(text).not.toContain(warning);
  expect(text).toContain("All settled. Nobody owes anything.");
  expect(text).toMatch(/C paid A 300\.00 9 Jan/);
});

test("it has the stay's address, but no wifi, safe, notes or checklist, and nobody outside the trip gets it", async () => {
  const { admin, bo, tripId, chen } = await tripWithTwoPhones();
  const was = (await admin.call(trip.GET, { tripId })).data;
  expect(was.stays).toEqual([]);
  await db.query(
    `insert into stays (id, trip_id, name, address, wifi_name, wifi_password, safes, check_in_time)
     values (gen_random_uuid(), $1, 'Driftwood', '8 Sandy Lane, Lorne', 'SECRETWIFI', 'SECRETPASS', '[{"name":"SECRETBOX","note":"SECRET4821"}]', '15:00')`, [tripId],
  );
  await db.query("update trips set notes = 'SECRETNOTE' where id = $1", [tripId]);
  await db.query("insert into checklist_items (id, trip_id, family_id, name, added_by, on_going, on_return) select gen_random_uuid(), $1, $2, 'SECRETITEM', id, true, false from members where trip_id = $1 limit 1", [tripId, chen]);
  for (const phone of [admin, bo]) {
    const { text } = await textOf(phone, tripId);
    expect(text).toContain("Driftwood 8 Sandy Lane, Lorne");
    expect(text).toContain("3 Jan – 10 Jan 2027");
    expect(text).toContain("Chen 1 adult, 2 children");
    expect(text).not.toContain("SECRET");
  }
  expect((await download(await newMember(), tripId)).status).toBe(404);
  expect((await download(new Phone(), tripId)).status).toBe(401);
  expect((await download(admin, tripId, "family", "yesterday")).status).toBe(400);
});

test("a receipt is marked, names in other alphabets work, and a long trip gets more pages", async () => {
  const { admin, bo, tripId, chen } = await tripWithTwoPhones();
  const first = body(chen, { description: "Café 🍕 चाय Ёлка" });
  await bo.call(expenses.POST, { tripId }, first);
  for (let i = 0; i < 40; i++) await bo.call(expenses.POST, { tripId }, body(chen, { description: `Expense ${i}`, date: "2027-01-06" }));
  await db.query(
    `insert into receipts (id, trip_id, expense_id, added_by, bytes, saved_at)
     select gen_random_uuid(), $1, $2, id, 5, now() from members where trip_id = $1 and family_id = $3`, [tripId, first.id, chen],
  );
  const { text, pages } = await textOf(admin, tripId);
  expect(pages).toBeGreaterThan(4);
  expect(text).toContain(`Page ${pages} of ${pages}`);
  for (let i = 0; i < 40; i++) expect(text).toContain(`Expense ${i} 100.00`);
  expect(text.match(/Receipt saved in the app/g)).toHaveLength(1);
  expect(text).toMatch(/Café.*Ёлка 100\.00/);
});

test("every page carries the app's name and a link to its website, and only the first has the heading", async () => {
  const { admin, tripId, chen } = await tripWithTwoPhones();
  for (let i = 0; i < 12; i++) await admin.call(expenses.POST, { tripId }, body(chen, { description: `Expense ${i}` }));
  const pdf = await getDocumentProxy(new Uint8Array(await (await download(admin, tripId)).arrayBuffer()));
  expect(pdf.numPages).toBeGreaterThan(1);
  const { text } = await extractText(pdf);
  expect(text[0]).toMatch(/^Hollyassist\s+Trip summary/);
  for (const [i, page] of text.entries()) {
    expect(page.match(/Made with Hollyassist/g)).toHaveLength(1);
    if (i > 0) expect(page).not.toContain("Trip summary");
    const links = (await (await pdf.getPage(i + 1)).getAnnotations()).map((a) => a.url);
    expect(links).toEqual(Array(i === 0 ? 2 : 1).fill(`${SITE_URL}/`));
  }
});

test("the file name works on every phone and computer", () => {
  expect(summaryFileName({ title: "Lake/house: “2027”?\n", familyName: "O'Neil" })).toBe("Lake house “2027” - O'Neil.pdf");
  expect(summaryFileName({ title: "Lake house", familyName: null })).toBe("Lake house.pdf");
});
