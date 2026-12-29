-- Two more ways to share an expense: between the children only, or all of it for one person or family.
alter table expenses drop constraint expenses_split_check;
alter table expenses add constraint expenses_split_check check (split in ('equal', 'person', 'kids', 'direct'));

-- Who a direct expense was for. Empty when it was for a whole family.
alter table expenses add column paid_for_member uuid;
alter table expenses add constraint expenses_paid_for_member
  foreign key (paid_for_member, trip_id) references members (id, trip_id);
