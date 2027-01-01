-- The date, at the stay, when the weather was last asked for. Decides whether a forecast update is due.
alter table stay_lookups add column asked_on date;
-- True when a member opening the trip asked for it, so that opening it again may retry after a failure.
alter table stay_lookups add column by_opening boolean not null default false;
