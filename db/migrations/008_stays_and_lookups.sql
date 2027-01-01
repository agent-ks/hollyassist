-- Where the group is staying. A trip can have none, one or several.
create table stays (
  id uuid primary key,
  added_order bigint generated always as identity,
  trip_id uuid not null references trips (id),
  address text not null check (address <> ''),
  -- Empty when the address was saved as typed, because it wasn't found. Weather and places then aren't available.
  latitude double precision,
  longitude double precision,
  time_zone text,
  -- Only used when a trip has several stays.
  check_in date,
  check_out date,
  created_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null) and (latitude is null) = (time_zone is null)),
  check (check_out > check_in),
  unique (id, trip_id)
);
create index stays_by_trip on stays (trip_id, added_order);

-- The saved copy of the weather and the places for a stay, and whether a lookup is wanted or under way.
create table stay_lookups (
  stay_id uuid not null,
  trip_id uuid not null,
  kind text not null check (kind in ('weather', 'places')),
  state text not null check (state in ('waiting', 'running', 'done', 'failed')),
  -- Goes up each time a lookup is asked for, so that a slow, older answer can't overwrite a newer one.
  version integer not null default 1,
  retries integer not null default 0,
  -- True to look up every day again, and not only the days that are missing.
  everything boolean not null default false,
  changed_at timestamptz not null default now(),
  data jsonb,
  data_at timestamptz,
  primary key (stay_id, kind),
  foreign key (stay_id, trip_id) references stays (id, trip_id) on delete cascade
);
create index stay_lookups_by_trip on stay_lookups (trip_id);

-- Every call to an outside provider. Never holds what was searched for. No trip while one is still being created.
create table provider_calls (
  id bigint generated always as identity primary key,
  trip_id uuid references trips (id),
  person_id uuid,
  provider text not null,
  purpose text not null,
  called_at timestamptz not null default now(),
  worked boolean not null,
  result text not null
);
create index provider_calls_by_time on provider_calls (called_at);

-- When the admin last tapped "Update weather and places".
alter table trips add column lookups_asked_at timestamptz;
