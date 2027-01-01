import { expect, test } from "vitest";
import { customShares, formatAmount, formatPercent, MAX_AMOUNT, overpaid, parseAmount, parseShare, positions, splitAmount, transfers, unsettledAmount, withSign, type Headcount } from "@/lib/money";

const A = { id: "A", adults: 2, children: 2 };
const B = { id: "B", adults: 2, children: 0 };
const C = { id: "C", adults: 1, children: 2 };
const all = [A, B, C];

const expenses = [
  { amount: 900_00, paidByFamilyId: "A", shares: splitAmount(900_00, "equal", all) },
  { amount: 180_00, paidByFamilyId: "B", shares: splitAmount(180_00, "person", all) },
  { amount: 120_00, paidByFamilyId: "C", shares: splitAmount(120_00, "equal", [B, C]) },
];

test("the worked example: shares", () => {
  expect(expenses.map((e) => e.shares)).toEqual([
    { A: 300_00, B: 300_00, C: 300_00 },
    { A: 80_00, B: 40_00, C: 60_00 },
    { B: 60_00, C: 60_00 },
  ]);
});

test("the worked example: balances and transfers, before and after C settles", () => {
  const before = positions(["A", "B", "C"], expenses, []);
  expect(before).toEqual([
    { familyId: "A", paid: 900_00, cost: 380_00, balance: 520_00 },
    { familyId: "B", paid: 180_00, cost: 400_00, balance: -220_00 },
    { familyId: "C", paid: 120_00, cost: 420_00, balance: -300_00 },
  ]);
  expect(unsettledAmount(before)).toBe(520_00);
  const owed = transfers(before);
  expect(owed).toEqual([
    { fromFamilyId: "C", toFamilyId: "A", amount: 300_00 },
    { fromFamilyId: "B", toFamilyId: "A", amount: 220_00 },
  ]);
  const after = positions(["A", "B", "C"], expenses, [owed[0]]);
  expect(transfers(after)).toEqual([owed[1]]);
  // Settling never changes what the trip cost.
  expect(after.map((p) => p.cost)).toEqual(before.map((p) => p.cost));
});

test("100.00 between three families gives the leftover cent to the first", () => {
  expect(splitAmount(100_00, "equal", all)).toEqual({ A: 33_34, B: 33_33, C: 33_33 });
  expect(splitAmount(100_00, "equal", [B, C, A])).toEqual({ B: 33_34, C: 33_33, A: 33_33 });
  expect(splitAmount(2, "equal", all)).toEqual({ A: 1, B: 1, C: 0 });
});

test("shares always add up, and transfers always clear every balance", () => {
  // A fixed sequence of "random" numbers, so a failure can be repeated.
  let seed = 7;
  const random = (max: number) => (seed = (seed * 48271) % 2147483647) % max;
  for (let round = 0; round < 300; round++) {
    const families: Headcount[] = Array.from({ length: 1 + random(8) }, (_, i) => ({
      id: `f${i}`, adults: 1 + random(30), children: random(31),
    }));
    const ids = families.map((f) => f.id);
    const spent = Array.from({ length: 1 + random(12) }, () => {
      const amount = random(20) === 0 ? MAX_AMOUNT : 1 + random(500_000);
      const some = families.filter(() => random(2));
      const shares = splitAmount(amount, random(2) ? "equal" : "person", some.length ? some : families);
      expect(Object.values(shares).reduce((a, b) => a + b)).toBe(amount);
      return { amount, paidByFamilyId: ids[random(ids.length)], shares };
    });
    const before = positions(ids, spent, []);
    expect(before.reduce((sum, p) => sum + p.balance, 0)).toBe(0);
    const owed = transfers(before);
    expect(owed.length).toBeLessThan(ids.length);
    expect(positions(ids, spent, owed).every((p) => p.balance === 0)).toBe(true);
  }
});

test.each([
  ["45", 45_00], ["45.5", 45_50], ["45.50", 45_50], [".5", 50], ["0.07", 7], ["12,50", 12_50], ["1,200", 1200_00],
  ["1,200.05", 1200_05], ["1 200", 1200_00], ["19.99", 19_99], ["", null], ["0", null], ["-5", null], ["1.234", null],
  ["1.2.3", null], ["abc", null], ["9999999999", null],
])("reads %j as an amount", (typed, cents) => {
  expect(parseAmount(typed)).toBe(cents);
});

test("amounts are shown with two decimals, and can be read back", () => {
  expect(formatAmount(1200_00)).toBe("1,200.00");
  expect(formatAmount(7)).toBe("0.07");
  expect(parseAmount(formatAmount(MAX_AMOUNT))).toBe(MAX_AMOUNT);
});

test("a kids only expense is shared by the number of children, and leaves out families without any", () => {
  expect(splitAmount(100_00, "kids", all)).toEqual({ A: 50_00, C: 50_00 });
  // The leftover cent never lands on a family without children, even when it was added first.
  expect(splitAmount(100_01, "kids", [B, C, { ...A, children: 1 }])).toEqual({ C: 66_68, A: 33_33 });
  expect(() => splitAmount(100_00, "kids", [B])).toThrow();
});

test("only a family that paid more than it owed is shown as overpaid", () => {
  const ids = ["A", "B", "C"];
  const after = (amount: number) => {
    const paid = [{ fromFamilyId: "C", toFamilyId: "A", amount }];
    return positions(ids, expenses, paid).map((p) => overpaid(p, paid));
  };
  expect(after(300_00)).toEqual([0, 0, 0]);
  expect(after(250_00)).toEqual([0, 0, 0]);
  expect(after(350_00)).toEqual([0, 0, 50_00]);
  // B still owes 220: 170 to A, and the extra 50 to C.
  const paid = [{ fromFamilyId: "C", toFamilyId: "A", amount: 350_00 }];
  expect(transfers(positions(ids, expenses, paid))).toEqual([
    { fromFamilyId: "B", toFamilyId: "A", amount: 170_00 },
    { fromFamilyId: "B", toFamilyId: "C", amount: 50_00 },
  ]);
  const refunded = [...paid, { fromFamilyId: "A", toFamilyId: "C", amount: 50_00 }];
  expect(positions(ids, expenses, refunded).map((p) => overpaid(p, refunded))).toEqual([0, 0, 0]);
});

test("a percentage split gives leftover cents only to families with a share", () => {
  const percent = (amount: number, a: number, b: number, c: number) => customShares(amount, "percent", { C: c, A: a, B: b }, all);
  expect(percent(100_00, 33_33, 33_33, 33_34)).toEqual({ A: 33_33, B: 33_33, C: 33_34 });
  expect(percent(10, 33_33, 33_33, 33_34)).toEqual({ A: 4, B: 3, C: 3 });
  expect(percent(1, 0, 50_00, 50_00)).toEqual({ B: 1, C: 0 });
  expect(percent(100_00, 33_33, 33_33, 33_33)).toBeNull();
  expect(percent(100_00, 33_33, 33_33, 33_35)).toBeNull();
  expect(percent(MAX_AMOUNT, 33_33, 33_33, 33_34)).toEqual({ A: 33_329_999_999 + 1, B: 33_330_000_000, C: MAX_AMOUNT - 2 * 33_330_000_000 });
});

test("an amount split must add up to the whole amount", () => {
  const amounts = (b: number) => customShares(100_00, "amount", { A: 65_00, B: b, C: 0 }, all);
  expect(amounts(35_00)).toEqual({ A: 65_00, B: 35_00 });
  expect([amounts(34_99), amounts(35_01)]).toEqual([null, null]);
});

test("custom shares always add up, and balances add up to zero", () => {
  let seed = 11;
  const random = (max: number) => (seed = (seed * 48271) % 2147483647) % max;
  for (let round = 0; round < 300; round++) {
    const families = Array.from({ length: 2 + random(8) }, (_, i) => ({ id: `f${i}` }));
    const amount = random(10) === 0 ? MAX_AMOUNT : 1 + random(random(2) ? 20 : 500_000);
    let left = 100_00;
    const values = Object.fromEntries(families.map((f, i) => {
      const value = i === families.length - 1 ? left : random(3) ? random(left + 1) : 0;
      left -= value;
      return [f.id, value];
    }));
    const shares = customShares(amount, "percent", values, families)!;
    expect(Object.values(shares).reduce((a, b) => a + b)).toBe(amount);
    expect(Object.keys(shares)).toEqual(families.map((f) => f.id).filter((id) => values[id] > 0));
    for (const [id, share] of Object.entries(shares)) expect(Math.abs(share - (amount * values[id]) / 100_00)).toBeLessThanOrEqual(1);
    const all = positions(families.map((f) => f.id), [{ amount, paidByFamilyId: "f0", shares }], []);
    expect(all.reduce((sum, p) => sum + p.balance, 0)).toBe(0);
  }
});

test("reads and shows the numbers of a custom split", () => {
  expect(["", "0", "33.33", "33,3", "12.345", "-1", "x"].map(parseShare)).toEqual([0, 0, 33_33, 33_30, null, null, null]);
  expect([33_33, 50_00, 12_50].map(formatPercent)).toEqual(["33.33%", "50%", "12.5%"]);
  expect([withSign(35_00, "AUD"), withSign(1234_50, "EUR")]).toEqual(["$35.00", "€1,234.50"]);
});
