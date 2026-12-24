create table checklist_items (
  -- The phone chooses the id, so retrying on poor signal can't add an item twice.
  id uuid primary key default gen_random_uuid(),
  added_order bigint generated always as identity,
  trip_id uuid not null references trips (id),
  -- Empty means shared with every family. Otherwise only this family may see it.
  family_id uuid,
  added_by uuid not null,
  name text not null check (name <> ''),
  on_going boolean not null,
  on_return boolean not null,
  created_at timestamptz not null default now(),
  check (on_going or on_return),
  foreign key (family_id, trip_id) references families (id, trip_id),
  foreign key (added_by, trip_id) references members (id, trip_id),
  unique (id, trip_id)
);
create index checklist_items_by_trip on checklist_items (trip_id, added_order);

-- One tick for going and a separate one for returning.
create table checklist_ticks (
  item_id uuid not null,
  trip_id uuid not null,
  leg text not null check (leg in ('going', 'return')),
  member_id uuid not null,
  ticked_at timestamptz not null default now(),
  primary key (item_id, leg),
  foreign key (item_id, trip_id) references checklist_items (id, trip_id) on delete cascade,
  foreign key (member_id, trip_id) references members (id, trip_id)
);
