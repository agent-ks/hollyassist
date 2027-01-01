# Hollyassist

A phone-first web app for families sharing a holiday. `REQUIREMENTS.md` is the source of truth: read it in full
before building, and build only the prompt that was asked for. The owner is not a developer, so explain things in plain
language and give click-by-click steps for anything they must do themselves.

## Hosting and code rules (set by the owner)

- Host on Vercel's free plan, with a free Neon PostgreSQL database. Ask before choosing any paid service.
- Read the database address from `DATABASE_URL`. Never put passwords or keys in the code.
- Apply database changes automatically during the Vercel build, without deleting existing data.
- The owner does the Vercel and Neon setup. Do not put the app online; give click-by-click steps instead
  (keep `docs/DEPLOY.md` up to date).
- The GitHub repository is public, so nothing private may be committed or written in a pull request.
- Open a pull request when finished, and explain it in plain language.
- When the owner changes what the app does, update `REQUIREMENTS.md` in the same pull request, and the other `.md` files
  where they mention it.

## Database changes

- Add a new numbered file in `db/migrations`. Never edit one that has been merged: it will not run again.
- `scripts/migrate.mjs` runs from the `buildCommand` in `vercel.json` and refuses SQL that drops or deletes data.
- The old version of the app keeps running while a build updates the database, so changes must work with both versions:
  add tables, or columns that are optional or have a default.
- New tables that mention a family or member should use the pairs `(family_id, trip_id)` / `(member_id, trip_id)` as
  foreign keys, without cascade. That keeps them on the right trip and stops a family with expenses being deleted.

## How the code is laid out

- `app/api`: the server. Every trip route starts with `requireMember` or `requireAdmin` from `lib/session.ts`, and every
  query is limited to that trip. Hiding a button is never the access check.
- `app/**/page.tsx`, `components`: the screens. `useLive` refreshes every 15 seconds and on focus; `useSave` keeps
  what was typed when saving fails. Keep form state apart from `useLive` data, so a refresh never overwrites typing.
- Checklists: every query on `checklist_items` uses `VISIBLE` or `requireItem` from `lib/checklist.ts`, so another
  family's private items are never sent, and look the same as items that don't exist.
- `lib/options.ts`: `STARTER_ITEMS`, the one-tap common items. They are always added as private to the member's family.
- `components/stays.tsx` and `StayForm` in `components/stay-fields.tsx`: "Your stay", which any member can change through
  `PUT stays`. The details are plain text by the owner's choice. `editable` in `lib/stays.ts` lists the fields, and is
  compared with `was` so that nobody overwrites someone else's change.
- Trip notes are saved with the text that person started from (`was`), and refused if someone else has changed them since.
- `lib/share.ts`: the message that sends who pays whom. It only words the amounts that `lib/money.ts` worked out.
- `lib/stays.ts`: which stay each day uses. `lib/save-stays.ts` saves stays and decides which lookups a change needs.
- `lib/lookups.ts`: claims and runs lookups, and decides when the admin may update or try again. Ask for
  one inside `changeTrip`, then call `lookUpLater` once the trip is saved. Opening a screen must never cause one, except
  the forecast updates in `askIfDue`.
- `lib/weather.ts`: fetches the usual weather and the forecast, which are saved side by side for each day, and decides when
  an update is due. `lib/weather-words.ts` works out the season and the one line. Never label usual weather as a forecast.
- `lib/places.ts`: looks up the places near a stay. `lib/hours.ts` reads their opening hours, and gives null for anything it
  can't read for certain. Never guess hours. `PLACE_KINDS` in `lib/options.ts` holds the types.
- `lib/suggestions.ts`: every checklist suggestion rule, with no screen, server or database code. A rule gives "unknown" when
  data is missing. Never change a `key` that is in use, because answers are saved with it. `lib/offers.ts` adds what is
  listed and answered. Every query on `suggestion_answers` is limited to the member's family and the shared list.
- `tests/samples/open-meteo.json`: real responses, so the tests never call Open-Meteo.
- `lib/providers`: one file for each outside service, chosen in `index.ts`. Every call goes through `callProvider`, which
  records it. No Google services: the
  "Check on Google Maps" link is a plain web address. Never send or record names, notes, wifi or safe details, and never log an address,
  a search or a key.
- Stays go only to joined members: never to an invite or to `/super`. Show the providers' linked credits beside their data.
- `lib/money.ts`: every money calculation, in whole cents, with no screen, server or database code. Screens and server
  both use it; never repeat a calculation elsewhere.
- `lib/trips.ts`: every change to a trip runs inside `changeTrip`, which refuses changes to a completed trip and lets
  one change happen at a time. A test checks that every route that changes a trip uses it.
- `lib/describe.ts`: the words for how an expense was split, used wherever a split is shown.
- `components/settle.tsx`: sends the amount owed and the amount really paid. The server checks the first against the current
  transfer, so a second tap is refused. `overpaid` in `lib/money.ts` decides who is shown as owing a negative amount.
- `lib/expenses.ts`: reads and saves money.
  Shares and the paying family are saved with the expense, and change only when that expense is saved again.
- `components/reports.tsx`: the whole report on one card, used by members and by `/super`. The owner wants it simple enough
  to screenshot for people without the app: no charts, no per-person figures, no buttons on the card, and nothing that
  depends on who is looking. Sending and settling go below it. The total and each family open `Working`.
- `lib/super-admin.ts`: `/super` is read only, and opens with `SUPER_ADMIN_PASSCODE` from the server settings. Never send
  it private checklist items, trip notes, stay details, invite links, email addresses or personal keys.
- A person is remembered by a private key in an httpOnly cookie. The database stores only its hash.
- Everything about trips needs an account: `requireAccount` in `lib/session.ts`, which `requireMember` uses. A test tries
  every trip route without one. People without an account can only see an invite, and the names of trips that this device
  joined before accounts existed, so that they can sign up and keep them.
- `lib/login.ts`: a code sent by email (`lib/email.ts`) confirms the address before an account is created or a password
  replaced. The password locks a copy of the private key (`sealed_key`), and logging in unlocks it, so there is no second
  kind of session. Replacing the password replaces the key, which logs out every device. Never log or return passwords,
  codes or email addresses, and never send an email address to other members or to `/super`.
- `scripts/check-settings.mjs` stops the production build when the email settings are missing or refused, because
  otherwise nobody could sign up. It only warns about a missing Geoapify key, because the app works without one.
- `app/trip/[tripId]/page.tsx`: a short list of rows, each with one line, that open their details or form in a panel. The
  owner found the earlier sections crowded, so add a row and a panel rather than a section.
- `components/sheet.tsx`: the panel that slides over a screen. A tap outside doesn't close it while it holds a form.
- `components/install.tsx`: the Add to Home Screen button. The icon is drawn in `app/icon.svg`; `app/apple-icon.png` and
  `public/icon-*.png` are the same drawing with square corners, because phones round the corners themselves.
- Keep every form and screen to F1 to F5: defaults go in the one-line `Defaults` control, not in extra fields.

## Commands

- `npm run dev`, `npm run build`, `npm run typecheck`
- `npm run db:migrate`: updates the database in `DATABASE_URL`
- `node scripts/check-settings.mjs`: runs first in the Vercel build, and does nothing outside production
- `npm test`: needs a separate `TEST_DATABASE_URL` (see `.env.example`)

Check screens at 320px wide as well as on a normal phone, with no sideways scrolling.
