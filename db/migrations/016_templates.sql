-- A reusable copy of a trip's families and checklists, private to the person who saved it. It has no link to the trip, so
-- neither can change the other.
create table templates (
  -- The phone chooses the id, so a second try can't save it twice.
  id uuid primary key,
  person_id uuid not null references people (id),
  name text not null check (name <> ''),
  currency text not null,
  -- [{"id", "name", "adults", "children", "own"}]. "own" is the family of the person who saved it.
  families jsonb not null,
  -- [{"name", "shared", "onGoing", "onReturn", "bringing"}]. "bringing" is the id of one of the families, or null.
  items jsonb not null,
  created_at timestamptz not null default now()
);
create index templates_by_person on templates (person_id, created_at);
