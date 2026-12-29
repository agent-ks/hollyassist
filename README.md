# Hollyassist

A small web app for families going on holiday together. It works mainly on phones, in the browser or from the home screen.

- **Trips:** create one, add the families, and invite people with a link. Keep the address and booking details in the trip notes.
- **Checklists:** shared with everyone or private to one family, for going and for returning, with a one-tap starter list and who is bringing what.
- **Expenses:** split equally, per person, between the kids only, or paid in full for one person, with who owes whom worked out for you.
- **Reports:** trip cost, who paid what, and the expenses behind every figure. Send who pays whom as a message.
- **Accounts:** log in with an email address and password on any device to see all your trips.

## Documents

- [REQUIREMENTS.md](REQUIREMENTS.md): what the app does, the calculation rules, and what could come next.
- [docs/DEPLOY.md](docs/DEPLOY.md): putting it online and changing its settings, step by step.
- [CLAUDE.md](CLAUDE.md): the rules and code layout that Claude Code follows.

## Running it on a computer

1. Install Node 22 and PostgreSQL, and create two empty databases: one for the app, and one for the tests.
2. Copy `.env.example` to `.env.local` and set both database addresses.
3. To create accounts, also set `EMAIL_ADDRESS` and `EMAIL_APP_PASSWORD`, because signing up needs an emailed code.
4. Run `npm install`, `npm run db:migrate` and `npm run dev`, then open <http://localhost:3000>.

Run the tests with `npm test`. They use only the test database, and send no emails.
