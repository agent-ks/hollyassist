-- Set when the admin marks a trip complete, which makes it read only. Emptied when it is reopened.
alter table trips add column completed_at timestamptz;

-- Recent tries at the super admin passcode, so nobody can guess it by trying thousands.
-- "caller" is a scrambled form of the internet address, not the address itself.
create table super_admin_attempts (
  id bigint generated always as identity primary key,
  caller text not null,
  tried_at timestamptz not null default now()
);
create index super_admin_attempts_by_caller on super_admin_attempts (caller, tried_at);
