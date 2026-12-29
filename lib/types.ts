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
  /** Null when not logged in. Trips are then those joined on this device before accounts existed. */
  email: string | null;
  lastName: string;
  lastFamilyName: string;
  trips: TripSummary[];
};

/** A trip that isn't in an account. */
export type LooseTrip = { name: string; memberName: string };

/** When it isn't opened, this device has trips outside any account, so the person is asked what to do with them. */
export type LoginResult =
  | { opened: true }
  | { opened: false; trips: LooseTrip[]; currentKey: string };

/**
 * When it isn't opened, either somebody is logged in ("email") and is asked whether to add the link's trips, or this
 * device has other trips that aren't in an account.
 */
export type LinkResult =
  | { opened: true }
  | { opened: false; trips: LooseTrip[]; email: string; currentKey: null }
  | { opened: false; trips: LooseTrip[]; email: null; currentKey: string };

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
  /** Empty when nobody has written any. */
  notes: string;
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
  loggedIn: boolean;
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
  /** The family bringing it. Only for shared items on the going list. */
  bringingFamilyId: string | null;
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
  families: { id: string; name: string }[];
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
  /** For a direct expense. Null when it was for a whole family, which is then the only one in "shares". */
  paidForMemberId: string | null;
  paidForName: string | null;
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
