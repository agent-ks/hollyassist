-- Which suggestion an item came from. Empty for items that people wrote themselves.
alter table checklist_items add column suggestion text;
-- True once somebody chose to keep it although it no longer looks needed, so that nobody is asked again.
alter table checklist_items add column suggestion_kept boolean not null default false;

-- The answers to suggestions. Unanswered ones are worked out each time, and never saved.
create table suggestion_answers (
  id bigint generated always as identity primary key,
  trip_id uuid not null references trips (id),
  -- Empty when it was added to the shared list, which answers it for every family. Otherwise only this family may know.
  family_id uuid,
  suggestion text not null check (suggestion <> ''),
  answer text not null check (answer in ('added', 'declined')),
  -- Whether the forecast supported it when it was declined. If not, the forecast may offer it once more.
  on_forecast boolean not null default false,
  answered_at timestamptz not null default now(),
  foreign key (family_id, trip_id) references families (id, trip_id)
);
-- One answer for each list, however many people tap at once.
create unique index suggestion_answers_once
  on suggestion_answers (trip_id, suggestion, coalesce(family_id, '00000000-0000-0000-0000-000000000000'));
