-- Plain text notes about a stay. Everything is optional, now including the address.
alter table stays drop constraint stays_address_check;
alter table stays add column name text not null default '';
-- By the clock where the stay is, such as 15:00.
alter table stays add column check_in_time text check (check_in_time ~ '^([01]\d|2[0-3]):[0-5]\d$');
alter table stays add column check_out_time text check (check_out_time ~ '^([01]\d|2[0-3]):[0-5]\d$');
alter table stays add column wifi_name text not null default '';
alter table stays add column wifi_password text not null default '';
-- A list of {"name", "note"}.
alter table stays add column safes jsonb not null default '[]';

-- The trip notes used to hold the address and the check-in time too. Moves those lines to the first stay, but only a whole
-- line that is clearly one of them, and only where nothing would be lost. Any other line stays in the notes.
do $$
declare
  trip record;
  stay record;
  line text;
  found text[];
  address text;
  arrival text;
  hour int;
  rest text[];
begin
  for trip in select t.id, t.notes from trips t where t.notes <> '' loop
    select s.id, s.address into stay from stays s where s.trip_id = trip.id order by s.check_in, s.added_order limit 1;
    address := null;
    arrival := null;
    rest := '{}';
    foreach line in array string_to_array(trip.notes, E'\n') loop
      if address is null and length(line) <= 200 and line !~* 'check[- ]?in' then
        found := regexp_match(line, '^\s*address\s*[:–-]\s*(\S.*?)\s*$', 'i');
        if found is null then
          found := regexp_match(line, '^\s*(\d+[A-Za-z]?(?:[/-]\d+[A-Za-z]?)? (?:[A-Z][\w''’-]* ){1,3}(?:Road|Rd|Street|St|Avenue|Ave|Drive|Dr|Lane|Ln|Court|Ct|Crescent|Cres|Parade|Pde|Place|Pl|Way|Highway|Hwy|Terrace|Tce|Close|Esplanade|Boulevard|Blvd)\M.*?)\s*$');
        end if;
        if found is not null and (stay.id is null or position(lower(found[1]) in lower(stay.address)) > 0) then
          address := found[1];
          continue;
        end if;
      end if;
      if arrival is null then
        found := regexp_match(line, '^\s*check[- ]?in(?:\s+time)?\s*(?:is\M|[:–-])?\s*(?:at\M|from\M|after\M)?\s*(\d{1,2})(?:[:.]([0-5]\d))?\s*(am|pm)?\s*\.?\s*$', 'i');
        if found is not null then
          hour := found[1]::int;
          -- Without am or pm, only a time such as 15:00 is certain.
          if found[3] is not null and hour between 1 and 12 then
            hour := hour % 12 + case when lower(found[3]) = 'pm' then 12 else 0 end;
          elsif found[3] is not null or found[2] is null or hour not between 12 and 23 then
            hour := null;
          end if;
          if hour is not null then
            arrival := lpad(hour::text, 2, '0') || ':' || coalesce(found[2], '00');
            continue;
          end if;
        end if;
      end if;
      rest := rest || line;
    end loop;

    if address is not null or arrival is not null then
      if stay.id is null then
        insert into stays (id, trip_id, address, check_in_time) values (gen_random_uuid(), trip.id, coalesce(address, ''), arrival);
      else
        update stays set check_in_time = arrival where id = stay.id;
      end if;
      update trips set notes = regexp_replace(array_to_string(rest, E'\n'), '^\s+|\s+$', '', 'g') where id = trip.id;
    end if;
  end loop;
end $$;
