-- An optional login for a person, so their trips open on any phone or browser.
create table logins (
  person_id uuid primary key references people (id),
  -- An email address in lower case, or a 10-digit mobile number.
  login text not null unique,
  name text not null check (name <> ''),
  -- The person's private key, locked with their password. Neither can be read from here.
  sealed_key text not null,
  created_at timestamptz not null default now()
);

-- Recent tries at logging in, so nobody can guess a password by trying thousands.
-- "caller" is a scrambled login or internet address.
create table login_attempts (
  id bigint generated always as identity primary key,
  caller text not null,
  tried_at timestamptz not null default now()
);
create index login_attempts_by_caller on login_attempts (caller, tried_at);
create index login_attempts_by_time on login_attempts (tried_at);
