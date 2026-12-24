// The shapes the server sends to the screens.
export type TripSummary = {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  familyName: string;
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
  /** Only sent to the trip admin. */
  inviteCode: string | null;
  families: Family[];
  me: { id: string; name: string; familyId: string; isAdmin: boolean };
};

export type Invite = {
  name: string;
  startDate: string;
  endDate: string;
  families: { id: string; name: string }[];
  /** Set when this device has already joined. */
  tripId: string | null;
  lastName: string;
};
