-- Places are now looked up by other types and with more details, so the ones already saved need looking up once more.
-- This offers the trip admin "Try again". Opening a screen still doesn't cause a lookup.
update stay_lookups set state = 'failed', retries = 0 where kind = 'places' and state = 'done';
