import { expect, test } from "vitest";
import { dateRange, tripPhase } from "@/lib/dates";

test("trips are current on their first and last day", () => {
  const trip = { startDate: "2027-01-03", endDate: "2027-01-10" };
  expect(tripPhase(trip, "2027-01-02")).toBe("upcoming");
  expect(tripPhase(trip, "2027-01-03")).toBe("current");
  expect(tripPhase(trip, "2027-01-10")).toBe("current");
  expect(tripPhase(trip, "2027-01-11")).toBe("completed");
});

test("date ranges read naturally", () => {
  expect(dateRange("2027-01-03", "2027-01-10")).toBe("3 Jan – 10 Jan 2027");
  expect(dateRange("2026-12-30", "2027-01-02")).toBe("30 Dec 2026 – 2 Jan 2027");
  expect(dateRange("2027-01-03", "2027-01-03")).toBe("3 Jan 2027");
});
