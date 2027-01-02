# Hollyassist

A phone-first web app for families sharing a holiday. `REQUIREMENTS.md` is the source of truth: read it in full
before building, and build only the prompt that was asked for. The owner is not a developer, so explain things in plain
language and give click-by-click steps for anything they must do themselves.

## Start here

- Prompts 1 to 5 and all of phase 2 are built, merged and online at
  <https://hollyassist-umber.vercel.app>. The owner is testing by hand, so expect corrections and small features.
- The public website (W1 to W11, “Public website” in `REQUIREMENTS.md`) is at `/`, and the app starts at `/trips`.
- Phase 3 (P3-R1 to P3-R8 in `REQUIREMENTS.md`) is built too, and analytics was checked on the live site. The owner
  put off the PostHog dashboard: when they ask for it, follow `docs/DASHBOARD.md` one step at a time and wait for "done". For new requirements, use
  one pull request each: **stop after each one and ask the owner to approve and merge it before starting the next.**
- The owner shouldn't have to repeat anything. Before asking them, look in `REQUIREMENTS.md`: "Where everything is" turns
  the words on a screen into a place, "Choices made" says what was already decided and why, and "Known gaps" lists what
  was never asked for.
- For a correction: find the requirement, reproduce the problem, fix it, and add a test that fails without the fix. If the
  app already does what the requirement says, tell the owner that this is a change, and update the requirement.
- If a request contradicts itself or an earlier choice, take the reading that keeps the feature usable, say so plainly in
  the pull request and the reply, and add it to "Choices made".
- Keep these files complete: whatever the next session would need to know belongs here, not only in a conversation.

## What the owner likes

- Simple, uncrowded screens and short forms. No charts, no squeezed or cut-off labels, and details in panels.
- Reports that make sense as a screenshot, to people without the app.
- Plain language, and pictures of changed screens with made-up details.
- Free services only. No Google services except Google Analytics on public pages (P3-R7), text messages, or Google and Facebook sign-in for now.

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

- `site`: the public website, apart from the app. `content` holds the words, `components` the parts, `site.css` its styles, and
  `config.ts` the prices and store addresses. `app/(site)` only gives each page an address. `app/(app)` holds the app's
  screens with their own layout and `globals.css`. The two never share styles, and links between them are plain `<a>` links.
- A new public page needs a folder in `app/(site)`, its path in `site/pages.ts`, and `seo()`. Everything not listed there is
  sent as `noindex` by `next.config.ts`. Never list a screen of the app. A test checks the lists, links and pictures.
- When the app changes, check what the website says about it: `site/content/features.ts`, `faq.ts`, `help.ts`, the privacy
  policy, and the screens in `public/site` (390 by 800 at double size, made-up details). Never add made-up reviews or numbers.
- `proxy.ts`: sends somebody this device remembers from `/` to `/trips`. It is never an access check.
- `app/api/contact`: emails the contact form to the app's own mailbox with `sendToOwner`. Never save or log a message.
- `app/api`: the server. Every trip route starts with `requireMember` or `requireAdmin` from `lib/session.ts`, and every
  query is limited to that trip. Hiding a button is never the access check.
- `app/(app)/**/page.tsx`, `components`: the screens. `useLive` refreshes every 15 seconds and on focus; `useSave` keeps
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
- `components/weather.tsx`: the one line and the compact Weather panel, which the owner asked to keep to one line for each day.
- `lib/places.ts`: looks up the places near a stay. `lib/hours.ts` reads their opening hours, and gives null for anything it
  can't read for certain. Never guess hours. `PLACE_KINDS` in `lib/options.ts` holds the types.
- `lib/suggestions.ts`: every checklist suggestion rule, with no screen, server or database code. A rule gives "unknown" when
  data is missing. Never change a `key` that is in use, because answers are saved with it. `lib/offers.ts` adds what is
  listed and answered. Every query on `suggestion_answers` is limited to the member's family and the shared list.
- `tests/samples/open-meteo.json`: real responses, so the tests never call Open-Meteo. Never commit recorded responses from
  Visual Crossing: its terms forbid publishing the data, and this repository is public.
- Weather comes from Visual Crossing, with `VISUAL_CROSSING_API_KEY`. Open-Meteo is only for development without the key, and the live
  app must never use it, because the privacy policy no longer names it. Each saved day says who it came from (`by`), so that the right credit is shown.
- `lib/providers`: one file for each outside service, chosen in `index.ts`. Every call goes through `callProvider`, which
  records it. No Google services: the
  "Check on Google Maps" link is a plain web address. Never send or record names, notes, wifi or safe details, and never log an address,
  a search or a key.
- Stays go only to joined members: never to an invite or to `/super`. Show the providers' linked credits beside their data.
- `lib/money.ts`: every money calculation, in whole cents, with no screen, server or database code. Screens and server
  both use it; never repeat a calculation elsewhere.
- Custom splits are saved as `percent` or `amount` in `expenses.split`. The phone sends the typed numbers (`custom`), and
  `customShares` in `lib/money.ts` works out the shares on both sides. `expense_shares.percent` is in hundredths.
- Personal expenses have their own table, `personal_expenses`, and only `loadPersonal` in `lib/expenses.ts` reads them, for
  the member's own family. Never add them to `loadMoney`, `loadReport` or a `Report`, because every family and `/super` get
  those. `findExpense` decides who may change either kind, and `putExpense` moves one between shared and personal.
- Receipt photos: `lib/receipts.ts` keeps them in a private Vercel Blob store, named only by their ID. Every query that shows
  one uses its `VISIBLE`, so a personal receipt is only for that family. Photos are sent after the expense is saved, and
  outside `changeTrip`. Never give a browser the storage's address. `removed_at` hides a photo at once, and `clearReceipts`
  deletes the file, so a storage failure never blocks deleting an expense. `STORAGE_LIMIT` and `MONTHLY_UPLOADS` stop
  before the free limit, because passing it locks every photo for 30 days.
- `lib/shrink.ts` makes the photo smaller on the phone. `lib/jpeg.ts` checks it on the server and removes hidden details.
- Trip summary: `lib/summary.ts` decides what it says, `lib/summary-pdf.ts` only draws it, and `components/summary.tsx` shows
  the same on the screen. Without `own`, `loadSummary` reads no personal expenses; with it, only the member's own family's.
  It never reads the wifi, safes, notes or checklist. The owner chose not to email it. A new route that makes the
  PDF must be added to `outputFileTracingIncludes` in `next.config.ts`, or the fonts in `assets/fonts` are missing online.
- `drawLogo` in `lib/summary-pdf.ts` repeats the drawing in `app/icon.svg`, as `site/components/logo.tsx` does. Change all three together.
- Templates: `lib/templates.ts` saves and uses them. One row holds the whole copy, with IDs of its own, so nothing in it points
  at a trip. Every query is limited to `person_id`. When a trip gets a new setting or kind of item, decide whether a template
  should copy it. Saving one doesn't use `changeTrip`, because it only reads the trip and must work on a completed one.
- "My year": `app/api/year/route.ts` reads each trip's figures for the person's own family, and adds them up with `familyCost`.
  `lib/year.ts` puts trips into years and keeps currencies apart. Its chart is the only one the owner asked for.
- `canCreateTrip` in `lib/plan.ts` is the only place that decides who may create a trip. Joining, expenses and reports must
  never ask it. Don't build payments or subscriptions until the owner asks.
- Screens and messages say "organiser" for the trip admin. The code says `isAdmin`. It is a role on one trip.
- `components/family-cost.tsx`: "My family's trip cost", kept off the summary card because that is shared as a screenshot.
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
  it private checklist items, personal expenses, receipts, trip notes, stay details, invite links, email addresses or personal keys.
- A person is remembered by a private key in an httpOnly cookie. The database stores only its hash.
- Everything about trips needs an account: `requireAccount` in `lib/session.ts`, which `requireMember` uses. A test tries
  every trip route without one. People without an account can only see an invite, and the names of trips that this device
  joined before accounts existed, so that they can sign up and keep them.
- `lib/login.ts`: a code sent by email (`lib/email.ts`) confirms the address before an account is created or a password
  replaced. The password locks a copy of the private key (`sealed_key`), and logging in unlocks it, so there is no second
  kind of session. Replacing the password replaces the key, which logs out every device. Never log or return passwords,
  codes or email addresses, and never send an email address to other members or to `/super`.
- Deleting an account: `lib/delete-account.ts` (J11). Shared records stay, so no total changes. The `members` row stays as
  "Former member" with an empty `person_id` while anything still refers to it, so **every list of who is on a trip must ask for
  `person_id is not null`**. Trips nobody else has joined are deleted whole. A new table that mentions a trip, a member or a
  person must be added there: `tests/delete-account.test.ts` checks every table with a `trip_id` or `person_id`. It doesn't use
  `changeTrip`, because a completed trip must not stop anybody from leaving. `/help/delete-account` is the page for the app stores.
- Analytics (P3-R7): `lib/analytics.ts` is the only file that talks to PostHog or Google Analytics, and a test checks that. Screens call
  `track`, after saving has worked. `lib/analytics-events.ts` is the list of events, properties and page patterns, kept free of browser
  code for a later phone app. Anything not on it is dropped, so never add free text, an ID, an amount or an address to it. A new screen
  needs its pattern in `pageOf`. PostHog is sent plain messages, without its script. Google's script loads only where `isPublicPage`
  allows, so leaving `/signup` must stay a full page load (`<a>` or `location.assign`, never `<Link>` or the router). Nothing is sent
  until `chooseAnalytics("yes")`, which only `components/consent.tsx` calls: the bar, and the "Analytics settings" button that opens it again. Both stylesheets have
  their own `.consent` rules. The three `NEXT_PUBLIC_` settings are public, and are
  put in during the build. Call `personChanged` after logging in, and `forgetPerson` after logging out.
- `scripts/check-settings.mjs` stops the production build when the email settings are missing or refused, because
  otherwise nobody could sign up. It also stops it when a private PostHog key was pasted, because that would become public. It only warns about a
  missing Geoapify or weather key, photo storage or analytics, because the app works without them.
- `app/(app)/trip/[tripId]/page.tsx`: a short list of rows, each with one line, that open their details or form in a panel. The
  owner found the earlier sections crowded, so add a row and a panel rather than a section.
- `components/sheet.tsx`: the panel that slides over a screen. A tap outside doesn't close it while it holds a form.
- `components/install.tsx`: the Add to Home Screen button. The icon is drawn in `app/icon.svg`; `app/apple-icon.png` and
  `public/icon-*.png` are the same drawing with square corners, because phones round the corners themselves.
- Keep every form and screen to F1 to F5: defaults go in the one-line `Defaults` control, not in extra fields.

## Where things are saved

| Table | Holds |
| --- | --- |
| `people`, `logins`, `email_codes`, `login_attempts` | The hashed key of each person, their account, codes waiting to be used, and tries |
| `trips`, `families`, `members` | A trip with its notes and `completed_at`, its families, and who joined as which family |
| `checklist_items`, `checklist_ticks`, `suggestion_answers` | Items (`family_id` is null when shared), one tick for each list, and answers to suggestions |
| `expenses`, `expense_shares`, `settlements` | Whole cents, with each family's share saved |
| `personal_expenses` | What a family spent only on itself |
| `receipts` | Which photos belong to which expense. The photos are in Vercel Blob. Rows are kept after a photo is deleted, to count uploads |
| `stays`, `stay_lookups`, `provider_calls` | Stays with their details, the saved weather and places, and a record of calls |
| `templates` | Each person's private copies of a trip's families and checklists |
| `super_admin_attempts` | Tries at the `/super` passcode |

## Commands

- `npm run dev`, `npm run build`, `npm run typecheck`
- `npm run db:migrate`: updates the database in `DATABASE_URL`
- `node scripts/check-settings.mjs`: runs first in the Vercel build, and does nothing outside production
- `npm test`: needs a separate `TEST_DATABASE_URL` (see `.env.example`)

## Checking a change

- `tests` has one file for each part, and runs against a real PostgreSQL database. `tests/helpers.ts` has `Phone`, which
  acts as one person's device, and ready-made trips with one or two families. Add to the file for that part.
- The test files share one database. One with a pretend photo storage must call `takeTurnsWithPhotos`, or it can clear another file's photos.
- Two tests cover every trip route: one tries it without an account, and one checks that changes use `changeTrip`. A new
  route must pass both.
- Also try the change in a real browser (Playwright), as an admin and as a second family, and once as somebody outside the
  trip. Build first, then use `next start`. Check at 320px and 390px wide: no sideways scrolling, nothing cut off, and
  every button at least 44px tall.
- The browser scripts aren't kept in the repository. For analytics, build with made-up values for the three settings, and answer
  `*.i.posthog.com`, `googletagmanager.com` and `google-analytics.com` in Playwright's `route`. Never send test visits to the real ones. To run without real services, replace `fetch` for
  `api.geoapify.com` and `weather.visualcrossing.com`, and for `vercel.com` and `*.blob.vercel-storage.com`, in a file loaded with `NODE_OPTIONS=--require`, and point `EMAIL_SERVER` at a small local mail server
  (`smtp://localhost:2525`). Repeated runs reach the app's own limit on tries: clear `login_attempts` in the local
  database only.
- Never use the live site or its database for tests.
- The tests start new databases, so also run a new migration on a local database that already has data.
