// The shapes the server sends to the screens.
import type { Position, Shares, Split, Transfer } from "./money";

export type TripSummary = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  familyName: string;
  completed: boolean;
};

export type Me = {
  /** Null until this device has created, joined or opened something. */
  personalKey: string | null;
  lastName: string;
  lastFamilyName: string;
  trips: TripSummary[];
};

export type Family = {
  id: string;
  name: string;
  adults: number;
  children: number;
  members: { id: string; name: string; isAdmin: boolean }[];
};

export type Trip = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  currency: string;
  /** Complete trips are read only. */
  completed: boolean;
  /** Only sent to the trip admin. */
  inviteCode: string | null;
  families: Family[];
  me: { id: string; name: string; familyId: string; isAdmin: boolean };
};

export type Invite = {
  name: string;
  startDate: string;
  endDate: string;
  completed: boolean;
  families: { id: string; name: string }[];
  /** Set when this device has already joined. */
  tripId: string | null;
  lastName: string;
};

export type Leg = "going" | "return";
export type Tick = { name: string; familyName: string };

export type ChecklistItem = {
  id: string;
  name: string;
  /** False means only the member's own family can see it. */
  shared: boolean;
  onGoing: boolean;
  onReturn: boolean;
  /** Added by this member. */
  mine: boolean;
  going: Tick | null;
  return: Tick | null;
};

export type Checklist = {
  tripName: string;
  endDate: string;
  completed: boolean;
  familyName: string;
  items: ChecklistItem[];
};

export type Payer = { familyId: string; memberId: string | null };

export type Expense = {
  id: string;
  description: string;
  amount: number;
  date: string;
  paidByFamilyId: string;
  paidByMemberId: string | null;
  paidByName: string | null;
  split: Split;
  allFamilies: boolean;
  shares: Shares;
  addedById: string;
};

export type Settlement = {
  id: string;
  fromFamilyId: string;
  toFamilyId: string;
  amount: number;
  date: string;
  markedByName: string;
};

/** What the reports show. The same for every family, and for the super admin. */
export type Report = {
  tripName: string;
  currency: string;
  completed: boolean;
  /** In the order they were added. */
  families: { id: string; name: string; adults: number; children: number; members: { id: string; name: string }[] }[];
  /** Newest first. */
  expenses: Expense[];
  settlements: Settlement[];
  positions: Position[];
  transfers: Transfer[];
};

export type Money = Report & { me: { id: string; familyId: string; isAdmin: boolean } };

export type SuperTrip = {
  id: string;
  name: string;
  adminName: string;
  startDate: string;
  endDate: string;
  currency: string;
  completed: boolean;
  families: string[];
  cost: number;
  unsettled: number;
};
