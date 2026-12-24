-- A person is one identity (a phone, or several phones sharing a personal link).
-- Only a hash of their private key is stored.
create table people (
  id uuid primary key default gen_random_uuid(),
  key_hash text not null unique,
  created_at timestamptz not null default now()
);

create table trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  start_date date not null,
  end_date date not null,
  currency char(3) not null,
  invite_code text not null unique,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table families (
  id uuid primary key default gen_random_uuid(),
  -- "The order they were added", which later decides who gets leftover cents.
  added_order bigint generated always as identity,
  trip_id uuid not null references trips (id),
  name text not null check (name <> ''),
  adults int not null default 2 check (adults between 1 and 30),
  children int not null default 0 check (children between 0 and 30),
  created_at timestamptz not null default now(),
  -- Lets later tables (checklists, expenses, settlements) prove that a family is on their trip.
  unique (id, trip_id)
);
create unique index families_name_per_trip on families (trip_id, lower(name));

-- One person's place on one trip, within one family.
create table members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips (id),
  person_id uuid not null references people (id),
  family_id uuid not null,
  name text not null check (name <> ''),
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  -- No cascade: the database itself refuses to delete a family that has members.
  foreign key (family_id, trip_id) references families (id, trip_id),
  unique (trip_id, person_id),
  unique (id, trip_id)
);
create unique index members_one_admin_per_trip on members (trip_id) where is_admin;
create index members_by_person on members (person_id);
create index members_by_family on members (family_id);
