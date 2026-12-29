import { expect, test } from "vitest";
import { formatAmount, MAX_AMOUNT, overpaid, parseAmount, perPerson, positions, splitAmount, transfers, unsettledAmount, type Headcount } from "@/lib/money";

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
  expect(before.map((p, i) => perPerson(p.cost, [4, 2, 3][i]))).toEqual([95_00, 200_00, 140_00]);
  expect(perPerson(1200_00, 9)).toBe(133_33);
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
