-- Empty once that person has deleted their account. The row stays only while the trip's shared records need it.
alter table members alter column person_id drop not null;
-- Empty once the whole trip is deleted. The row stays until the photo is gone from the storage, and to count uploads.
alter table receipts alter column trip_id drop not null;
alter table receipts alter column added_by drop not null;
