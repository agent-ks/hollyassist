-- Address, check-in time, booking reference and anything else everyone on the trip needs.
alter table trips add column notes text not null default '';

-- The family bringing a shared item. Empty means nobody has said yet.
alter table checklist_items add column bringing_family_id uuid;
alter table checklist_items add constraint checklist_items_bringing_family
  foreign key (bringing_family_id, trip_id) references families (id, trip_id);
