// What the trip summary says, with no drawing. The amounts are the ones on the Reports screen.
import { dateRange, shortDate } from "./dates";
import type { Db } from "./db";
import { balanceText, expenseSplitText, headcountText } from "./describe";
import { loadPersonal, loadReport } from "./expenses";
import { familyCost, formatAmount, overpaid } from "./money";
import { loadReceipts } from "./receipts";
import type { Member } from "./session";
import type { PersonalExpense, Report } from "./types";

export type SummaryData = {
  report: Report;
  startDate: string;
  endDate: string;
  /** Only the name, address and dates. Wifi and safe details must never be added here. */
  stays: { name: string; address: string; checkIn: string | null; checkOut: string | null }[];
  /** For one family's own copy. Null for the copy for everyone, which has nothing private. */
  familyId: string | null;
  /** That family's own. */
  personal: PersonalExpense[];
  /** The IDs of the expenses with a photo that this family may see. */
  withReceipt: string[];
};

/** With "own", it has the personal expenses of the member's own family. Another family's are never read. */
export async function loadSummary(db: Db, me: Member, own: boolean): Promise<SummaryData> {
  const report = await loadReport(db, me.tripId);
  const trip = await db.query<Pick<SummaryData, "startDate" | "endDate">>(
    `select start_date as "startDate", end_date as "endDate" from trips where id = $1`, [me.tripId],
  );
  const stays = await db.query<SummaryData["stays"][number]>(
    `select coalesce(name, '') as name, coalesce(address, '') as address, check_in as "checkIn", check_out as "checkOut"
     from stays where trip_id = $1 order by check_in, added_order`, [me.tripId],
  );
  return {
    report, ...trip.rows[0], stays: stays.rows, familyId: own ? me.familyId : null,
    personal: own ? await loadPersonal(db, me) : [], withReceipt: Object.keys(await loadReceipts(db, me)),
  };
}

/** One line, with an amount on the right if it has one. "under" is smaller, below it. */
export type Row = { text: string; amount?: string; under?: string[]; strong?: boolean };
export type Section = { title: string; note?: string; rows: Row[]; newPage?: boolean };
export type Summary = {
  title: string;
  intro: string[];
  warning: string | null;
  sections: Section[];
  /** Null on the copy for everyone. */
  familyName: string | null;
};

export function summaryOf({ report, startDate, endDate, stays, familyId, personal, withReceipt }: SummaryData, date: string): Summary {
  const { families, expenses, settlements, positions, transfers, currency } = report;
  const name = (id: string) => families.find((f) => f.id === id)!.name;
  const mine = familyId && name(familyId);
  const receipt = (id: string) => (withReceipt.includes(id) ? ["Receipt saved in the app"] : []);
  const settled = (side: "fromFamilyId" | "toFamilyId", id: string) =>
    settlements.reduce((sum, s) => sum + (s[side] === id ? s.amount : 0), 0);
  const places = stays.filter((s) => s.name || s.address);

  const sections: Section[] = [];
  if (places.length) {
    sections.push({
      title: places.length === 1 ? "Stay" : "Stays",
      rows: places.map((s) => ({
        text: s.name || s.address,
        under: [...(s.name && s.address ? [s.address] : []), ...(s.checkIn && s.checkOut ? [dateRange(s.checkIn, s.checkOut)] : [])],
      })),
    });
  }
  sections.push(
    { title: "Families", rows: families.map((f) => ({ text: f.name, under: [headcountText(f)] })) },
    {
      title: "Who pays whom",
      rows: transfers.length
        ? transfers.map((t) => ({ text: `${name(t.fromFamilyId)} pays ${name(t.toFamilyId)}`, amount: formatAmount(t.amount) }))
        : [{ text: expenses.length ? "All settled. Nobody owes anything." : "No shared expenses, so nobody owes anything." }],
    },
    {
      title: "Each family",
      rows: [
        ...positions.map((p) => {
          const [sent, received] = [settled("fromFamilyId", p.familyId), settled("toFamilyId", p.familyId)];
          const facts = [`Paid ${formatAmount(p.paid)}`, `Share ${formatAmount(p.cost)}`];
          if (sent) facts.push(`Sent ${formatAmount(sent)}`);
          if (received) facts.push(`Received ${formatAmount(received)}`);
          return { text: name(p.familyId), amount: balanceText(p.balance, overpaid(p, settlements)), under: [facts.join("  ·  ")] };
        }),
        { text: "Trip total", amount: formatAmount(positions.reduce((sum, p) => sum + p.cost, 0)), strong: true },
      ],
    },
  );
  if (settlements.length) {
    sections.push({
      title: "Settled payments",
      rows: settlements.map((s) => ({
        text: `${name(s.fromFamilyId)} paid ${name(s.toFamilyId)}`, amount: formatAmount(s.amount), under: [shortDate(s.date)],
      })),
    });
  }
  sections.push({
    title: "Shared expenses",
    rows: expenses.length
      ? expenses.map((e) => ({
          text: e.description,
          amount: formatAmount(e.amount),
          under: [
            `${shortDate(e.date)}  ·  Paid by ${e.paidByName ? `${e.paidByName} (${name(e.paidByFamilyId)})` : name(e.paidByFamilyId)}`,
            expenseSplitText(e, families),
            `Shares: ${families.filter((f) => e.shares[f.id]).map((f) => `${f.name} ${formatAmount(e.shares[f.id])}`).join(", ")}`,
            ...receipt(e.id),
          ],
        }))
      : [{ text: "No shared expenses." }],
  });
  if (familyId) {
    const cost = familyCost(familyId, expenses, personal);
    sections.push({
      title: `Your family only: ${mine}`,
      note: "Private to your family.",
      newPage: true,
      rows: [
        { text: "Your share of shared expenses", amount: formatAmount(cost.shared) },
        { text: "Your personal expenses", amount: formatAmount(cost.personal) },
        { text: "Your total trip cost", amount: formatAmount(cost.total), strong: true },
      ],
    });
  }
  if (personal.length) {
    sections.push({
      title: "Your personal expenses",
      rows: personal.map((e) => ({
        text: e.description, amount: formatAmount(e.amount),
        under: [`${shortDate(e.date)}  ·  Added by ${e.addedByName}`, ...receipt(e.id)],
      })),
    });
  }
  return {
    title: report.tripName,
    intro: [dateRange(startDate, endDate), `${mine ? `Summary for ${mine}, made` : "Made"} on ${shortDate(date)} ${date.slice(0, 4)}`, `Amounts in ${currency}`],
    warning: transfers.length ? "Not final: some payments are outstanding" : null,
    sections,
    familyName: mine,
  };
}

/** Safe on every phone and computer, such as "Lake house.pdf" or "Lake house - Chen.pdf". */
export const summaryFileName = ({ title, familyName }: Pick<Summary, "title" | "familyName">) =>
  `${(familyName ? `${title} - ${familyName}` : title).replace(/[\p{C}\\/:*?"<>|]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 100)}.pdf`;
