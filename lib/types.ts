// The shapes the server sends to the screens.
import type { DayWeather, FoundPlace } from "./providers/types";
import type { Suggestion } from "./suggestions";
import type { Position, Shares, Split, Transfer } from "./money";

export type TripSummary = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  familyName: string;
  completed: boolean;
  /** This person's role on this trip. A member otherwise. */
  organiser: boolean;
};

/** What a trip cost the person's own family. "tripTotal" is every family's shared expenses, as in the trip's report. */
export type YearTrip = TripSummary & { currency: string; tripTotal: number; shared: number; personal: number; total: number };

export type Me = {
  /** The account's random ID, for its owner only. Null when not logged in. */
  id: string | null;
  /** Null when not logged in. Trips are then those joined on this device before accounts existed. */
  email: string | null;
  lastName: string;
  lastFamilyName: string;
  trips: TripSummary[];
};

/** What deleting the account would do to each trip. */
export type Leaving = {
  /** Trips that nobody else has joined, which are deleted completely. */
  deleted: string[];
  /** "organiser" is who takes over, if this person organises it. "owing" when their family still has money to settle. */
  kept: { name: string; organiser: string | null; owing: boolean }[];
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

/** Averages for that date in recent years. "rainyDays" is the percentage of past days with rain. */
export type UsualDay = { high: number; low: number; humidity: number | null; wind: number | null; rainyDays: number | null; by?: string };
/** "by" is the provider. Days saved before there were two don't say, and came from Open-Meteo. */
export type ForecastDay = DayWeather & { fetchedAt: string; by?: string };
/** The usual weather stays saved once there is a forecast, and is never shown as one. */
export type SavedDay = { date: string; usual: UsualDay | null; forecast: ForecastDay | null };
/** "metres" and "seconds" are by car, unless "straight": then it is the straight-line distance, without a time. */
export type SavedPlace = FoundPlace & { kind: string; metres: number; seconds: number | null; straight: boolean };

/** The saved copy from a provider. An older copy is kept while looking again, and after a failure. */
export type StayLookup<T> = { state: "looking" | "done" | "failed"; data: T[] | null; updatedAt: string | null };

/** A safe, key or key box. Plain text, such as "Front door key box" and "4821". */
export type Safe = { name: string; note: string };

export type Stay = {
  id: string;
  /** Any of these can be empty. Plain text that every member can see and change. */
  name: string;
  address: string;
  /** By the clock where the stay is, such as "15:00". */
  checkInTime: string | null;
  checkOutTime: string | null;
  wifiName: string;
  wifiPassword: string;
  safes: Safe[];
  /** Null when the address was saved as typed. Weather and places then aren't available. */
  latitude: number | null;
  longitude: number | null;
  timeZone: string | null;
  /** Only set when a trip has several stays. */
  checkIn: string | null;
  checkOut: string | null;
  /** "days" rather than "data", because screens opened before an update to the app expect another shape there. */
  weather: { state: StayLookup<unknown>["state"]; days: SavedDay[]; updatedAt: string | null } | null;
  places: StayLookup<SavedPlace> | null;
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
  /** In the order they are visited. */
  stays: Stay[];
  /** For "Update weather and places". "from" is null when it can be used now. Null while looking, or with nothing to update. */
  update: { retry: boolean; from: string | null } | null;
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
  /** It came from a suggestion. */
  suggested: boolean;
  /** Asks whether it is still needed, such as "The forecast now looks dry. Still need this?" */
  ask: string | null;
};

export type Checklist = {
  tripName: string;
  endDate: string;
  completed: boolean;
  familyName: string;
  families: { id: string; name: string }[];
  /** Of the last stay, for the top of the return list. */
  checkOutTime: string | null;
  items: ChecklistItem[];
  /** Not answered yet by this family, nor added to the shared list by anyone. */
  suggestions: Suggestion[];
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
  /** In hundredths of a percent, only for a percentage split. */
  percents: Shares | null;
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

/** What a family spent only on itself. Only sent to that family's members, and never part of a Report. */
export type PersonalExpense = { id: string; description: string; amount: number; date: string; addedByName: string };

export type Money = Report & {
  me: { id: string; familyId: string; isAdmin: boolean };
  /** The member's own family's. Newest first. */
  personal: PersonalExpense[];
  /** "on" once the photo storage is set up. "byExpense" has the IDs of the photos this member may see. */
  receipts: { on: boolean; byExpense: Record<string, string[]> };
};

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

/** A reusable copy of a trip's families and checklists. Only sent to the person who saved it. */
export type Template = {
  id: string;
  name: string;
  currency: string;
  /** The family of the person who saved it. */
  own: { name: string; adults: number; children: number };
  others: { id: string; name: string }[];
  /** How many items are on each checklist. */
  sharedItems: number;
  ownItems: number;
};
