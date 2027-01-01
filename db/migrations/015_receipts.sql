-- Receipt photos. The photos themselves are in private file storage, named only by this ID.
create table receipts (
  id uuid primary key,
  added_order bigint generated always as identity,
  trip_id uuid not null references trips (id),
  -- Of a shared or a personal expense. Not a foreign key, because an expense keeps its ID when it moves between the two.
  expense_id uuid not null,
  added_by uuid not null,
  bytes int not null check (bytes > 0),
  created_at timestamptz not null default now(),
  -- Empty until the photo has reached the storage.
  saved_at timestamptz,
  -- Removed by somebody, or with its expense. The row is kept until the photo is gone too, and to count uploads.
  removed_at timestamptz,
  gone_at timestamptz,
  foreign key (added_by, trip_id) references members (id, trip_id)
);
create index receipts_by_expense on receipts (trip_id, expense_id);
create index receipts_to_clear on receipts (created_at) where gone_at is null;
