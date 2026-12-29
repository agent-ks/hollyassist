-- A person's login, so their trips open on any phone or browser. A row is added only after a code sent to the email
-- address has been entered, so every address here is confirmed.
create table logins (
  person_id uuid primary key references people (id),
  -- In lower case.
  email text not null unique,
  name text not null check (name <> ''),
  -- The person's private key, locked with their password. Neither can be read from here.
  sealed_key text not null,
  created_at timestamptz not null default now()
);

-- The latest code sent to each address, scrambled. Used once, for signing up or replacing a password.
create table email_codes (
  email text primary key,
  scrambled_code text not null,
  tries int not null default 0,
  expires_at timestamptz not null
);

-- Recent tries, so nobody can guess a password, or send thousands of emails.
-- "caller" is a scrambled email or internet address.
create table login_attempts (
  id bigint generated always as identity primary key,
  caller text not null,
  tried_at timestamptz not null default now()
);
create index login_attempts_by_caller on login_attempts (caller, tried_at);
create index login_attempts_by_time on login_attempts (tried_at);
