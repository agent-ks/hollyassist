-- What a family spent only on itself. In a table of its own, so nothing that reads the shared expenses can include it.
create table personal_expenses (
  id uuid primary key,
  added_order bigint generated always as identity,
  trip_id uuid not null references trips (id),
  family_id uuid not null,
  description text not null check (description <> ''),
  amount bigint not null check (amount > 0),
  spent_on date not null,
  added_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (family_id, trip_id) references families (id, trip_id),
  foreign key (added_by, trip_id) references members (id, trip_id),
  unique (id, trip_id)
);
create index personal_expenses_by_family on personal_expenses (trip_id, family_id, spent_on, added_order);
