# Hollyassist

A small web app for families going on holiday together. It works mainly on phones, in the browser or from the home screen.

- **Trips:** create one, add the families, and invite people with a link. Keep the booking reference in the trip notes.
- **My year:** what a year's trips cost your own family, with a total for each currency.
- **Templates:** save a trip's families and checklists, and start the next trip from them.
- **Stays:** keep the address, check-in times, wifi and key codes in one place. Say where you are staying, and every family sees the usual weather, then the forecast, and the nearest groceries, gas and restaurants.
- **Checklists:** shared with everyone or private to one family, for going and for returning, with a one-tap starter list, suggestions from the weather and places, and who is bringing what.
- **Expenses:** split equally, per person, between the kids only, in full for one person, or by your own percentages or amounts, with who owes whom worked out for you. Personal expenses stay private to your family. Attach photos of receipts.
- **Reports:** one simple summary to screenshot or send as a message, a trip summary to send as a PDF through any app, and the expenses behind every total.
- **Accounts:** log in with an email address and password on any device to see all your trips.

## The website

The public website is at `/` and its code is in [`site`](site). The app starts at `/trips`. To change the words, edit the files in
`site/content`. Prices and app store addresses are in `site/config.ts`.

## Documents

- [REQUIREMENTS.md](REQUIREMENTS.md): what the app does, the calculation rules, and what could come next.
- [docs/DEPLOY.md](docs/DEPLOY.md): putting it online and changing its settings, step by step.
- [CLAUDE.md](CLAUDE.md): the rules and code layout that Claude Code follows.

## Running it on a computer

1. Install Node 22 and PostgreSQL, and create two empty databases: one for the app, and one for the tests.
2. Copy `.env.example` to `.env.local` and set both database addresses.
3. To create accounts, also set `EMAIL_ADDRESS` and `EMAIL_APP_PASSWORD`, because signing up needs an emailed code.
4. To search for addresses and places, also set `GEOAPIFY_API_KEY`. It is optional.
   Weather works without a key, from Open-Meteo. The live app uses only Visual Crossing, with `VISUAL_CROSSING_API_KEY`.
   Receipt photos need `BLOB_READ_WRITE_TOKEN`, from a private Vercel Blob store, and are off without it.
5. Run `npm install`, `npm run db:migrate` and `npm run dev`, then open <http://localhost:3000>.

Run the tests with `npm test`. They use only the test database, send no emails, and call no outside providers.
