-- Money is stored as whole cents, never as decimals.
create table expenses (
  id uuid primary key default gen_random_uuid(),
  added_order bigint generated always as identity,
  trip_id uuid not null references trips (id),
  description text not null check (description <> ''),
  amount bigint not null check (amount > 0),
  spent_on date not null,
  -- The family is saved as well as the person, so somebody changing family never moves money by itself.
  paid_by_family uuid not null,
  -- Empty when the family that paid has nobody using the app.
  paid_by_member uuid,
  split text not null check (split in ('equal', 'person')),
  -- True if it was split between every family, so saving it again includes families added since.
  all_families boolean not null,
  added_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (paid_by_family, trip_id) references families (id, trip_id),
  foreign key (paid_by_member, trip_id) references members (id, trip_id),
  foreign key (added_by, trip_id) references members (id, trip_id),
  unique (id, trip_id)
);
create index expenses_by_trip on expenses (trip_id, spent_on, added_order);

-- The shares worked out when the expense was saved. They always add up to its amount.
create table expense_shares (
  expense_id uuid not null,
  trip_id uuid not null,
  family_id uuid not null,
  amount bigint not null check (amount >= 0),
  primary key (expense_id, family_id),
  foreign key (expense_id, trip_id) references expenses (id, trip_id) on delete cascade,
  foreign key (family_id, trip_id) references families (id, trip_id)
);

create table settlements (
  id uuid primary key default gen_random_uuid(),
  added_order bigint generated always as identity,
  trip_id uuid not null references trips (id),
  from_family uuid not null,
  to_family uuid not null,
  amount bigint not null check (amount > 0),
  settled_on date not null,
  marked_by uuid not null,
  created_at timestamptz not null default now(),
  check (from_family <> to_family),
  foreign key (from_family, trip_id) references families (id, trip_id),
  foreign key (to_family, trip_id) references families (id, trip_id),
  foreign key (marked_by, trip_id) references members (id, trip_id)
);
create index settlements_by_trip on settlements (trip_id, added_order);
