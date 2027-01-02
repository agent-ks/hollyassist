# Hollyassist: requirements

Dec 24, 2026 · @Kuldeep Singh

This is the brief for Hollyassist, kept up to date with the app. Last updated Jan 1, 2027.

**Phase 1, built and online:** everything under Requirements. This includes signing in with an email address and a password (J1, J3, J6 to J8), which every screen needs.

**Phase 2, built and merged:** stays, saved lookups, weather (P2-R1), places nearby (P2-R2), checklist suggestions (P2-R3) and stay details (P2-R4).

**Phase 3, built:** six requirements, built one at a time. The custom expense split (P3-R1), personal expenses (P3-R2), receipt photos (P3-R3), the trip summary (P3-R4), trip templates (P3-R5), and “My year” with roles on each trip (P3-R6) are all built. Analytics (P3-R7), and the consent message and privacy page that go with it (P3-R8), were added later.

**Not asked for yet:** A5 onwards under Suggested additions, except A6, A8 and A9, which became P3-R5, P3-R3 and P3-R1.

**To ask for a correction or a new feature:** say what you saw or want, and on which screen. Nothing already written here needs repeating. Each requirement has a label, such as C4, that can be used to point at it.

## Choices made

The original list left these open. The app uses the choice shown. To change one, change the matching requirement too.

| Open point | Choice in this brief | Where |
| --- | --- | --- |
| Web or React Native first | React web app, because an invite link then opens with nothing to install | Technical requirements |
| Does a child count as a full person in a per-person split? | Yes | Calculation rules |
| Who settles up | Families, not individual members | R4, R5 |
| Can families settle after the trip is complete? | No, so settle first, or the admin reopens the trip | T4 |
| How is a kids only expense shared? | By each family’s number of children, and families without children pay nothing | E2 |
| Is a direct expense part of the trip cost? | Yes, as the cost of the family it was for | E2 |
| How is paying too much shown? | As a negative amount owed, and it is paid back like any other transfer | R5 |
| Is a shared item ticked once, or once per family? | Once for everyone | C5 |
| Who can join a completed trip | Nobody new, until the admin reopens it | T4 |
| Is the starter checklist shared or private? | Private to the family that adds it, because each family needs its own passports and chargers | C7 |
| Who can write the trip notes | Any member, so whoever made the booking can add it | T5 |
| Charts | None. One plain summary is easier to read, and to share as a screenshot | R6, R7 |
| Sending codes | By email from a free Gmail account, because text messages need a paid service | J6, J8 |
| Sign-in | Required, with a confirmed email address and a password. Anyone holding the invite link could join as any family, so share it only with people you trust | J1, J3, J6 to J8 |
| Google for addresses, weather or places | Not used, because Google’s terms do not allow saving the data | Phase 2 |
| Who looks up weather and places | The server, once. Every family sees the saved copy | Phase 2 |
| Retrying a failed lookup | The admin taps “Try again”. A forecast update is also retried when a member opens the trip. Nothing on the free plan can wake the app every hour | Phase 2, P2-R1 |
| When the weather line changes from usual to forecast | Once the forecast covers at least half of the days that are left. Until the whole trip is covered, it starts with “Until” and a date | P2-R1 |
| What counts as groceries | Supermarkets, so small convenience shops are not listed | P2-R2 |
| Opening hours that are too unusual to work out for one day | Shown as they were listed, without “Open now”, rather than guessed | P2-R2 |
| A suggestion added to the shared list | Its quantity counts every family, because it is then for everyone | P2-R3 |
| A search that found no shop, restaurant or gas station within 50 km | Counts as far away. A distance that isn’t by road counts as missing | P2-R3 |
| Suggestions once the trip has started | Days and arrivals that have passed are ignored, and nothing is suggested after the last day | P2-R3 |
| Taking off an item that is no longer needed | It can be suggested again if the weather turns | P2-R3 |
| Who sees the Edit button for a stay | Every member, because every member can change every field | P2-R4 |
| Two people editing a stay at once | The second is told, instead of overwriting the first | P2-R4 |
| Who can change a personal expense | Anyone in the family, not only the person who added it | P3-R2 |
| Where “My family’s trip cost” goes | Below the summary card, so a screenshot of the card never shows it | P3-R2 |
| Removing a family that has only personal expenses left | Refused, so that nobody’s records are deleted without their knowing | P3-R2 |
| When receipt photos are sent | After the expense itself is saved, so a failed upload can never lose the expense | P3-R3 |
| The free photo storage is nearly full | New photos are refused with a message, because going over would lock the storage, and every saved photo, for 30 days | P3-R3 |
| Emailing the trip summary | Not done. The owner prefers to send the PDF through any app on the phone | P3-R4 |
| Which copy of the trip summary is shown first | The one for everyone, so a family’s private costs are not sent to a group by accident | P3-R4 |
| Words for the trip admin | “Organiser” on every screen and message, to match the labels on My trips. `/super` still says “Admin” | P3-R6 |
| “Contribution” to a trip, on “My year” | Our share of the trip’s total, not what we paid up front, so that settling up changes nothing. The trip’s report shows who paid what | P3-R6 |
| Chart on “My year” | One bar for each trip’s total, and one chart for each currency. Left out when a currency has one trip, because there is nothing to compare | P3-R6 |
| Checklist items that came from a suggestion | Not copied to a template, because they were for that trip’s weather and places. The new trip makes its own suggestions | P3-R5 |
| “Who is bringing it” in a template | Copied, and left empty if that family is unticked | P3-R5 |
| How often the forecast is updated | At most every 6 hours while people open the trip, instead of 14, 7 and 1 days before it. Visual Crossing’s terms say that an older forecast may not be shown as current | P2-R1 |
| Whether to keep the weather | Kept, on the free plan only. Ask the owner before any paid one | P2-R1 |
| The Weather panel | One line for each day, because the owner asked for a more compact screen. Daily humidity and millimetres of rain are left out | P2-R1 |
| Collecting reviews | Only with the App Store’s and Google Play’s own rating pop-ups, once the apps are published (A14). The owner wants no reviews kept or managed in Hollyassist, now or later. There is no reward for a review, because the stores don’t allow it | A14 |
| Shared expenses of somebody who deletes their account | Kept without their name, because the other families’ totals depend on them | J11 |
| Who organises a trip after the organiser deletes their account | Whoever joined first, without asking them, so that no trip is left without one. The screen names them before the account is deleted | J11 |
| Deleting an account while money is still owed | Allowed after a warning, because people have a right to leave. The family’s balance stays on the trip | J11 |
| Confirming that an account should be deleted | The password, and not an emailed code. “Forgot password?” is beside it | J11 |
| A copy of somebody’s information, and corrections | Still asked for with the contact form | A11 |
| How a split is named in analytics | The owner’s list has equal, selected, per person and custom. Kids only counts as per person, and one person as selected | P3-R7 |
| When a family counts as invited | When the organiser copies or sends the invite link, because there is one link for everybody | P3-R7 |
| Signing up from an invite | Counted in PostHog and not in Google Analytics, because the address holds the invite | P3-R7 |
| How PostHog is reached | With our own short messages, not its script, so that nothing private can be picked up by accident | P3-R7 |
| Analytics after an account is deleted | What was already counted stays with PostHog and Google under a random ID until it expires, and the privacy page says so | P3-R8 |
| The name on the privacy page | “Hollyassist”, spelled as everywhere else. It isn’t a registered business, and the page doesn’t claim that it is | P3-R8 |
| Price of Pro | Planned at A$4.99 a month or A$39 a year. Similar travel and bill-splitting apps ask about US$40 to US$50 a year. Marked as a plan that may change | W8 |
| Who would pay for Pro | Only the organiser. The website says that joining, adding expenses and seeing reports won’t need it, as P3-R6 requires | W8 |
| What Pro would add | Ideas, not promises: more room for photos, a second organiser, spreadsheet export, budgets and priority support. None is built | W8 |
| Opening the website’s address while logged in | Goes to My trips, because that is what people use it for | W2 |
| App store badges | Our own plain ones. Apple and Google allow their official badges only for a published app | W9 |
| How money is written in “$35.00 left” | With the sign of the trip’s currency, such as $ or €. Everywhere else keeps the code, such as AUD | P3-R1 |
| When rain is mentioned in the line | When a day’s chance of rain is 50% or more | P2-R1 |

## Public website

Asked for on Jan 1, 2027, after phase 3. The code is in `site/`, apart from the app, so that either can change alone.

- **W1. Pages.** `/` is the front page. `/features`, `/pricing`, `/help` with one page for each article, `/about`, `/contact`, `/privacy` and `/terms`. All are ready-made pages that don’t use the database. Only sending a contact message runs on the server.
- **W2. Getting into the app.** “Log in” and “Sign up free” are at the top right, and “Sign up free” is repeated on the page and in the menu’s place on a phone as the main button. My trips moved from `/` to `/trips`. Somebody the device remembers who opens `/` goes straight to My trips, also from an older home screen icon. From there, a link to `/` on our own pages still shows the website.
- **W3. Look.** A sticky header, a footer with every page, and movement: the headline’s words rise in and its last part changes twice, then rests on the real sentence, “Enjoy the holiday. Skip the awkward money talk.” Parts ease in on scrolling, and phones, cards, icons and buttons answer to the mouse. Nothing moves for people whose phone asks for less motion. Everything can be read without scripts. The screens shown are real ones, with made-up details.
- **W4. Logo.** An H made of two people joined by a smile, one of them the sun. It is also the app’s icon.
- **W5. Try the split.** A small calculator on the front page that uses the app’s own sums.
- **W6. Help centre.** Short articles with a search that runs on the reader’s device. Nothing typed there is sent anywhere.
- **W7. Contact form.** Name, email address, topic and message, emailed to the mailbox that sends the codes. Answering the email answers the person. Messages are never saved. The form never shows the mailbox’s address. The privacy page shows a contact address that the owner chose.
- **W8. Plans.** Free has everything today. Pro is “Coming soon” and cannot be bought. Nothing in the app checks for a plan (P3-R6).
- **W9. App stores.** Badges that say “Coming soon”, until the addresses are added in `site/config.ts`.
- **W10. Search engines.** Each public page has its own title, description, address and picture for shared links. There is a site map and facts in the form search engines read. Every screen of the app says “noindex”, so trips and invite links stay out of search results.
- **W11. Only what is true.** No made-up reviews, ratings, numbers of users or awards. Say on the site only what the app does.

## Product brief

Hollyassist is a small web app for families going on holiday together. They share one trip, tick off checklists, record expenses and see who owes whom at the end. Entering anything should take a few seconds, and the reports should be clear at a glance. It is for private use by a few families, works mainly on phones, and is reused for many trips.

**Words used below**

- **Trip:** one holiday, with a name, start date, end date and one currency.
- **Family:** a group on a trip, with a number of adults and a number of children.
- **Member:** one named person using the app within a family. A family can have several members, each on their own phone.
- **Organiser** (called the trip admin in this document and in the code): the member who created the trip. It is a role on one trip, never on the account. They also belong to one of its families.
- **Super admin:** the app owner, who can see every trip.

## Where everything is

| Screen | What is on it |
| --- | --- |
| The website | `/` and the pages listed under “Public website” |
| My trips (the app’s main screen, `/trips`) | Current, upcoming and completed trips, “Create a trip”, “Add to Home Screen”, and the account: change password, log out, analytics settings and delete account |
| Create an account, Log in, Forgot password | Email address, emailed code and password |
| Delete your account | Opened from My trips: what is deleted, what is kept on each trip, and the password |
| My year | Opened from My trips: a year picker, the totals, a chart and a table of the year’s trips |
| Create a trip | “Start from a template” (once there is one, and where templates are renamed or deleted), then the trip’s name, dates, stay and family |
| Invite link | The trip’s name and dates, then “Your name”, the family to tap and “Join trip” |
| Trip tab | Dates and currency, with “Edit trip” for the admin. Then rows that open a panel: Weather, Your stay, Nearby, Trip notes, Families, Invite people (admin), Your details, Save as template (admin), and Finish the trip or Reopen the trip (admin) |
| Checklist tab | “Going” and “Returning”, the check-out time (returning only), a box to add items, “Suggested for your trip”, the shared list, the family’s own list, and the starter list while it is offered |
| Expenses tab | “Add an expense”, then every shared expense with the family’s share, then the family’s own personal expenses. A small receipt icon opens the photos |
| Reports tab | The summary card to screenshot, “Send as a text message”, “Trip summary and PDF”, “Settle up”, “My family’s trip cost” and “Settled payments” |
| `/super` | Every trip and its report, read only, for the app owner |

### Who can do what

| Action | Who |
| --- | --- |
| Create a trip | Anyone with an account |
| Create a trip | Anyone with an account, including somebody who first joined through an invite |
| Delete an account | The signed-in person only, with their password |
| See “My year” | The signed-in person only, with their own family’s figures |
| Save a trip as a template, also when it is complete | The trip admin |
| See, use, rename or delete a template | Only the person who saved it |
| Edit the trip, add, edit or remove families, see the invite link, complete or reopen the trip, update weather and places | The trip admin |
| Change stays and their details, trip notes, shared checklist items and ticks, answer suggestions, add expenses | Any member |
| See or change private checklist items | Members of that family only. Not even the trip admin |
| See, add, change or delete a personal expense and its receipts | Members of that family only. Not even the trip admin or the super admin |
| See the receipts on a shared expense | Every member of the trip |
| Change or delete a shared expense, and its receipts | Whoever added it, or the trip admin |
| Mark a payment as settled, or undo it | Either family in it, or the trip admin |
| Anything, on a completed trip | Read only for everyone. The admin can reopen it |

## Requirements

### Simple forms (applies to every screen)

- **F1. Fewest possible fields.** Every form asks only for what the app cannot work without. Do not add any field that is not in the table below.
- **F2. Sensible defaults.** Fill in everything else automatically. Show the defaults as one short line that can be tapped to change, not as extra empty fields.
- **F3. Fast entry.** Use taps instead of typing wherever possible: plus and minus buttons for numbers of people, buttons for families, and a number keypad for amounts. After a checklist item is added, keep the cursor ready for the next one.
- **F4. One screen.** Each form fits on one phone screen with one main button. Anything can be edited later.
- **F5. Uncrowded trip screen.** The trip screen is a short list of rows, such as Weather, Your stay, Nearby, Trip notes and Families. Each row shows one short line, and tapping it opens the details or the form in a panel. New features on this screen add a row, not a section.

| Form | The person enters | Filled in automatically, can be changed |
| --- | --- | --- |
| Create a trip | Trip name, dates, their name, their family name | Currency AUD, 2 adults, 0 children. “Where are you staying?” is optional |
| Where are you staying? (optional, part of creating a trip) | A few letters of the address, then a tap on the right one | Location and time zone. Dates are asked for only when there are several stays |
| Save as template | Template name | The trip’s name |
| Start from a template (optional, part of creating a trip) | A tap on the template | Family name, numbers of people and currency. Every family and checklist is added unless it is unticked |
| Add a family | Family name | 2 adults, 0 children |
| Join a trip | Tap their family | Their name, from their account |
| Create an account | Their email address; then the emailed code, their name and a password | Name, if they joined a trip before accounts existed |
| Log in | Email address, password | Nothing |
| Replace a password | Their email address; then the emailed code and a new password | Email address, if they are logged in |
| Delete an account | Password | Nothing |
| Add a checklist item | Item name | Shared with all families, not marked for return |
| Add a return item | Item name | Shared with all families, return only |
| Add an expense | Amount, what it was for | Paid by them, today, split equally between all families |
| Add a personal expense | Amount, what it was for, after tapping “Personal” | Today |
| Split an expense by custom shares (optional) | A percentage or an amount for each family | Blank means zero |
| Mark as settled | One tap on the transfer | Amount, date, who marked it |
| Settle a different amount (optional) | The amount that was paid | Date, who marked it |
| Your stay (optional, any time later) | Any of: address, stay name, check-in and check-out times, wifi name and password, safes or keys | Nothing |
| Trip notes (optional) | Whatever they want to write | Nothing |
| Edit a checklist item | Any of: item name, who can see it, who is bringing it (shared items), also check when returning | What it already had |
| Edit a trip | Any of: trip name, dates, currency | What it already had |
| Edit a family | Any of: family name, adults, children | What it already had |
| Your details | Their name on this trip, or their family | What they already had |

### Trip setup (trip admin)

- **T1. Create a trip.** Anyone with an account can create a trip with a name, start date, end date and currency. They become the trip admin, enter their own name and add their own family.
- **T2. Add families.** Only the trip admin can add, edit or remove families. Each has a name, number of adults (1 to 30) and number of children (0 to 30). A family that has members or expenses, shared or personal, cannot be deleted. Removing one deletes its private checklist items.
- **T3. Invite by link.** Each trip has one invite URL that is hard to guess. The admin can copy it or send it through the phone’s share menu.
- **T4. Complete the trip.** The admin can mark the trip complete, which makes it read only for everyone. If any balance is unsettled, warn the admin first. Nobody new can join while it is complete. The admin can reopen the trip.
- **T5. Trip notes.** One optional box, opened from the trip screen, for the booking reference and general notes. The address, check-in time, wifi and keys are in “Your stay” (P2-R4). Any member can read and change it. If two people edit at once, the second is told instead of overwriting the first. The notes are not shown on the invite or to the super admin.

- **T6. Edit the trip.** The admin can change the name, dates and currency. Changing the currency changes only the label, and never converts amounts. The currencies are AUD, NZD, GBP, EUR, USD, CAD, CHF, FJD, HKD, IDR, INR, MYR, SGD, THB, AED and ZAR, all shown with two decimal places.

### Joining and seeing trips (all members)

- **J1. Accept an invite.** Opening the link shows the trip name and dates. After logging in or creating an account, the person checks their name and selects their family from the list set up by the trip admin. They cannot add or rename a family.
- **J2. Several people per family.** Any number of members can join under one family. All of them share the same family checklist and balance.
- **J3. Login required.** Every screen and every change needs an account, checked by the server. Opening an invite that was already accepted goes straight to the trip.
- **J4. Older personal links.** These were the way back to trips before accounts existed. They now only bring trips that are not in an account yet into one, and stop working after that.
- **J5. My trips.** The home screen lists every trip the member belongs to, labelled “Organiser” or “Member”, split into current, upcoming and completed. A trip whose end date has passed is listed under completed as “Ended, still open”, and can still be changed until the admin marks it complete. Data stays available after a trip ends.
- **J6. Create an account.** From the main screen or an invite link, with an email address. The app emails a 6-digit code, and the account is created only once the code is entered and a password is set. Trips joined on that device before accounts existed become part of it.
- **J7. Stay logged in.** Logging in on any phone or browser shows every trip the person has joined, without the invite link. The device stays logged in until they log out, change their password, or do not visit for 400 days. It keeps a private key and never the password.
- **J8. Forgotten password.** A “Forgot password?” link on the log-in screen emails a code, which sets a new password and logs out every other device. A code works for 15 minutes. “Change password” on the main screen works the same way.
- **J9. Add to Home Screen.** A button on the main screen puts the app on a phone’s home screen, with its own icon and no browser bars. Android opens its own install window. iPhones do not allow that, so the button shows the steps instead. It is hidden once the app is open from the home screen.

- **J10. Your details.** A member can correct their name on a trip, or the family they tapped when joining. They then see the new family’s private list and not the old one’s. Expenses they already added, shared or personal, stay with the old family.
- **J11. Delete the account.** “Delete account” on the main screen shows what will happen to each trip, warns if the family still has money to settle, and asks for the password. It happens at once, cannot be undone and logs out every device.
  - **Deleted:** the login, email address, name and templates. Also every trip that nobody else has joined, with its photos, and the family’s private checklist and personal expenses on other trips when nobody else in the family uses them.
  - **Kept:** everything shared on a trip that others have joined, so no total changes. The person’s name becomes “Former member”, and expenses they paid show only the family. The family’s own name stays.
  - **Organiser:** the role passes to whoever joined first among the people left, choosing those with an account first. This also works on a completed trip.

### Checklists (all members)

- **C1. Shared checklist.** Any member can add items that every family on the trip can see and tick.
- **C2. Family checklist.** Any member can add private items that only their own family can see and tick. The server must enforce this, so private items are never sent to other families.
- **C3. Return option.** When adding or editing an item, the member can switch on “Also check when returning”.
- **C4. Return checklist.** A separate view shows the items marked for return. Any member can also add items directly here that apply only to the return, such as cleaning, putting the bins out or turning on the dishwasher. These can be shared or private to their family, and do not appear in the going checklist. The view is always available, and is shown first from the day before the trip’s end date.
- **C5. Tick as done.** An item on both checklists has one tick for going and a separate tick for returning. Show who ticked it. Anyone who can see an item can untick it.
- **C6. Progress.** Each list shows how many items are done, such as “12 of 18”.
- **C7. Starter checklist.** One tap adds eight common items, such as passports, medicines and phone chargers, to the member’s own family checklist. Items the family can already see on the going list are not repeated, and the ones that are easy to leave behind are marked for return. The button is offered until the family can see any of these items on its checklist.
- **C8. Who is bringing it.** When editing a shared item on the going list, any member can tap the family that is bringing it, and every family sees the name under the item. It is optional and never asked for when adding. If that family is removed from the trip, the item stays with nobody chosen.
- **C9. Edit or delete an item.** Anyone who can see an item can rename or delete it, after a confirmation for deleting. A private item can be made shared, but only the person who added a shared item can make it private. An item added in the return checklist always stays there.

### Expenses (all members)

- **E1. Add an expense.** The member enters only the amount and what it was for. The date, payer and split are filled in as described in F2, and can be changed with a tap.
- **E2. Choose the split.** Each expense uses one of six splits:
  - **Equally between all families**
  - **Equally between selected families**
  - **Per person**, using each family’s headcount, for all families or selected ones
  - **Kids only**, using each family’s number of children, for all families with children or selected ones
  - **One person**, a direct expense paid in full for a person in another family, or for that whole family. Their family owes all of it
  - **Custom**, a percentage or an exact amount typed for each family (P3-R1)
- **E3. Preview.** Show each family’s share before saving.
- **E4. Edit or delete.** The member who added an expense, or the trip admin, can change or delete it. Balances update at once.
- **E5. Who can be the payer.** Any member, or a family as a whole if nobody in it has joined yet.
- **E6. Personal expenses.** A family can record what it spent only on itself (P3-R2).
- **E7. Receipt photos.** An expense can have up to 3 photos (P3-R3).

### Reports and settling up (all members)

- **R1. Trip cost.** Show the total cost of the trip and the cost for each family. There are no figures per person.
- **R2. Who paid what.** Show the total paid by each family. The expenses behind it show who in the family paid.
- **R3. What you owe.** The “Settle up” part says “You owe” or “You are owed” for the member’s own family, above the payments they can mark.
- **R4. Who pays whom.** Show all families the same short list of transfers that clears every balance, such as “Family B pays Family A 220.00”.
- **R5. Mark as settled.** Either family in a transfer, or the trip admin, can mark it paid. This saves a payment with its date and who marked it, updates the balances, and can be undone. If the amount paid was different, they can enter it instead. Paying less leaves the rest owed. Paying too much shows that family as owing a negative amount, such as “You owe −20.00”, and adds a transfer that pays it back.
- **R6. One summary to screenshot.** The whole report is one card with the trip total, who pays whom, and one row for each family with its cost, what it paid and what it owes or is owed. It also has the trip name, date and currency, so that it makes sense to someone without the app. It fits on one phone screen for a few families.
- **R7. No charts, and no buttons on the card.** Everything on it is plain text and figures. Sending, settling and undoing are below it. It says nothing that depends on who is looking, such as “yours”.
- **R8. Show the working.** Tapping the trip total or a family opens the expenses behind it, each with its amount, payer, split and shares, so anyone can check how a total was reached.
- **R9. Easy to read.** Names and amounts are never squeezed or cut off, and nothing scrolls sideways at phone width.
- **R10. Send who pays whom.** One button on the reports screen opens the phone’s share menu with the transfers written as a message, for a text or a family chat. Where there is no share menu, the message is copied instead. It appears once there are expenses.
- **R11. My family’s trip cost.** Each family sees its own full cost, with its personal expenses, below the summary card (P3-R2).

### Super admin (app owner)

- **S1. Private access.** The super admin page opens with a secret passcode kept in the server settings, never in the browser code. It stays open for 12 hours, and locks for 15 minutes after 10 wrong tries.
- **S2. All trips.** List every trip with its admin, dates, families, status, total cost and unsettled amount.
- **S3. Trip reports.** Open any trip’s reports, read only. Private family checklists, personal expenses, receipt photos, trip notes, stay details, invite links and email addresses are never sent to it.

## Phase 2 requirements

These are labelled P2 because R1 to R9 are already used for reports.

| Label | Requirement | Status |
| --- | --- | --- |
| Foundation | Stays, providers and saved lookups, described below | Built |
| P2-R1 | Season, usual weather and forecast, described below | Built |
| P2-R2 | Groceries, gas stations and restaurants near each stay, described below | Built |
| P2-R3 | Checklist suggestions, described below | Built |
| P2-R4 | Stay details, described below | Built |

**Main idea:** any member enters the stay. The server looks up weather and places once and saves them in the database, and every family sees the saved copy. Opening a screen never causes a lookup, except the forecast updates in P2-R1.

### Stays

- A trip can have none, one or several stays. A trip with none works as it did in phase 1.
- “Where are you staying?” is one optional field when creating a trip. After that, stays are changed under “Your stay” (P2-R4). It searches after 3 characters and a 300 ms pause, and the person picks a result. The address is never asked for twice.
- The address, latitude, longitude and time zone are saved. All weather and distances use that point.
- An address that is not found can be saved as typed. The app then says that weather and places are unavailable.
- Any member can change stays. Only joined members can see them, so they are not on the invite or sent to the super admin.
- One stay covers the whole trip. With several, each has a check-in and a check-out date, and they cannot overlap. Each day uses the stay where the group sleeps that night, and the last day uses the last stay. Gaps use the previous stay, or the next if there is none.

### Providers

- **Geoapify:** address search, places, place details, opening hours and driving distance. It needs a free key, kept in the server setting `GEOAPIFY_API_KEY`. Without it, addresses are saved as typed and everything else works.
- **Visual Crossing:** forecast and historical weather, with a free key kept in `VISUAL_CROSSING_API_KEY`. Its free plan allows commercial use, saving the data, and 1,000 records a day. A forecast of up to 15 days is 1 record, and so is each past day, so a new week-long stay uses about 65. Past the limit it refuses calls for a while, and saved weather stays on the screen. The paid “Metered” plan, which nobody has chosen, was US$0.0001 a record after the first 1,000 each day, in January 2027.
- **Open-Meteo:** the earlier provider. The live app never uses it, and has no weather if the Visual Crossing key is missing. It is kept only for development without a key. Weather it gave to older trips keeps its credit, because its licence requires that.
- No Google services, because Google’s terms do not allow saving this data.
- Each provider is behind a small interface, so it can be replaced. Ask the owner before adding any paid service.
- **Before the app sells anything or shows ads:** nothing more to do for the weather, because Visual Crossing’s free plan allows it.

### When the server looks things up

| What happened | Looked up |
| --- | --- |
| A stay is added, or its address changes | Weather and places, for that stay only |
| A stay is removed | Weather only, for the stay that gains days |
| Only dates change | Weather only |
| A forecast update is due, and a member opens the trip | The forecast only (P2-R1) |
| Families, headcounts, times, wifi or safes change | Nothing |
| The admin taps “Update weather and places”, in the Weather or Nearby panel | Both, at most once a day for each trip. Usual weather that is already saved is not looked up again |

- The trip is saved first, and the lookup runs separately, so a slow provider never blocks saving.
- Each lookup is claimed in the database first, so two phones cause one lookup.
- If a lookup fails, the old data stays. The admin can try again at most once an hour, up to 3 times.
- Keys stay on the server. Providers are sent only the address search, or a location and dates. They are never sent names, wifi or safe details.
- Every call is recorded with its trip, provider, time and result. What was searched for is not recorded. An address search while creating a trip has no trip yet, so it is recorded without one.
- Address searches have a limit for each person and each day, so that they cannot use up the free plan.
- Completed trips make no calls. Their saved places can still be read.

### P2-R1. Season, usual weather and forecast

**Season.** Worked out from the dates and latitude, with no outside call.

- South of the equator: December to February is summer, March to May autumn, June to August winter, and September to November spring. North is the reverse.
- A trip across two seasons uses the one with more days, or the first if equal.
- Within 23.5 degrees of the equator, no season is named.

**Usual weather.** Looked up once, when a stay or new days are added, and then kept.

- It uses the provider’s history for the same dates in the last 5 complete years, plus 3 days either side.
- For each trip day it saves the average high, low, humidity and maximum wind, and the share of past days with 1 mm of rain or more.
- The trip is described by its average high: hot from 30°C, warm from 23, mild from 16, cool from 8, otherwise cold.
- It is humid at 70% humidity or more with an average high of 23°C or more, often rainy when 40% or more of past days had rain, and usually dry at 15% or less.

**Forecast.** It reaches 15 days at most, counting today. In Australia it is 14 for about half of each day, because the app counts from the date in UTC. With Open-Meteo it is one day more.

- Trip days already in range are fetched at setup.
- Once part of the trip is in reach, and until it ends, it is updated when a member opens the trip and the last lookup was 6 hours ago or more. That is one call for each stay, for everyone. Nothing is updated while nobody opens the trip.
- Until that update arrives, or if it fails, the one line ends with the day the forecast is from, such as “Forecast from Sat 2 Jan.”
- If an update fails, the old forecast stays. Opening the trip tries again at most once an hour, up to 3 times.
- For each day it saves the weather code, high, low, humidity, rain chance and amount, maximum wind, maximum UV and when it was fetched.
- A forecast replaces the usual weather for that day only. The usual figures stay saved.

**Display.**

- One row at the top of the trip screen with a single line, such as “Summer. Usually hot and humid, 22 to 31°C, often rainy.” and later “Mostly sunny, 19 to 28°C. Rain likely Tuesday.”
- Tapping it opens a compact panel with one line for each day: the date, a small picture of the sky for a forecast, the chance of rain or share of rainy days, and the high and low. The days sit under one “Forecast” and one “Usual” heading, grouped by stay if there are several, with when they were updated. Humidity and millimetres are left out to keep it short, and humidity still counts in the one line and the suggestions.
- Usual weather is never presented as a forecast.
- The row is hidden once the trip is completed or its last day has passed.
- There is no weather tab, hourly data, map or large card.

### P2-R2. Places near each stay

**Lookup.** Done when a stay is added or its address changes, and when the admin updates. Members opening the trip never cause one.

- One search for each type, groceries, gas stations and restaurants, within 50 km and closest first. The nearest 2 of each are saved.
- The driving distance and time from the stay come from one request for all of them. If that fails, or there is no road, the straight-line distance is saved and labelled.
- Place details are requested only for a saved place with missing hours.
- For each place it saves the provider’s ID, type, name, address, coordinates, distance, drive time and opening hours.
- If part of an update fails, the distance or hours saved before are kept.

**Display.**

- A “Nearby” row on the trip screen, such as “Groceries 4 km, Gas 6 km, Restaurant 1 km”.
- Tapping it opens a panel, where places are grouped by type, with distance, drive time and hours. Before the trip it shows the hours on the arrival day at that stay, and during the trip it shows today’s.
- “Open now” or “Closed now” is worked out on the device from the saved hours and the stay’s time zone. It is shown only beside today’s hours.
- With several stays, it shows the current or next one, with a button for each to switch.
- Missing hours are shown as “Hours not listed” and never guessed. If a type has no places, it says “None found within 50 km”.
- Each place has a “Check on Google Maps” link. It is a normal web link with no key, and nothing is sent to Google unless it is tapped.
- A note says “Hours can change, especially on public holidays.”

### P2-R3. Checklist suggestions

Fixed rules suggest items from the saved season, weather, places, dates and headcounts. They are in one separate module, with no AI and no outside calls. Each day uses its forecast if there is one, and otherwise the usual weather. A rule whose data is missing is skipped.

A wet day has a forecast rain chance of 50% or more, or rain on 40% or more of past days.

| When | Family list | Also when returning |
| --- | --- | --- |
| Any wet day | Rain jackets, one per person | Yes |
| 2 or more wet days, and the family has children | Spare shoes and socks | Yes |
| High of 28°C or more, or UV of 6 or more | Sun hats, one per person | Yes |
| The same | Sunscreen | No |
| Humidity of 70% or more with a high of 26°C or more | Insect repellent | No |
| The same on 2 or more days | Light, quick-drying clothes | No |
| High of 25°C or more | Swimwear and towels | Yes |
| Spring | Hay fever medicine, if anyone needs it | No |
| High of 32°C or more | Refillable water bottles, one per person | Yes |
| Low of 10°C or less | Warm layers, one per person | Yes |
| Low of 2°C or less | Gloves and warm hats, one per person | Yes |
| Wind of 40 km/h or more, unless rain jackets are suggested | Windproof jackets | Yes |

| When | Shared list | Also when returning |
| --- | --- | --- |
| 2 or more wet days | Card or board games | Yes |
| High of 32°C or more | Cool box and ice packs | Yes |
| Nearest grocery store is a drive of 15 km or more | Buy groceries before you arrive | No |
| Every grocery store with known hours is closed on the arrival day, or closes by 6 pm | Plan the first dinner and breakfast | No |
| Nearest restaurant is a drive of 15 km or more | Plan meals to cook | No |
| Nearest gas station is a drive of 20 km or more | Fill the tank before the last stretch | No |
| Nearest gas station to the last stay is a drive of 20 km or more | Fill the tank before the drive home | Return only |
| 5 nights or more | Laundry detergent | No |

- If the stay has a check-in time (P2-R4), the 6 pm limit becomes 2 hours after it.
- With several stays, weather rules run once for the trip. Place rules run for each stay, and name it.

**Display and accepting.**

- “Suggested for your trip” sits above the checklist. It shows 5, then “Show more”, and is hidden when empty.
- Each row has the item, a quantity from the real headcount where it is one per person, and a reason. It says “forecast” only when it is one.
- Nothing adds itself. Tapping a row shows “Add to my family”, “Add to shared list” and “No thanks”, for any member.
- Accepted suggestions become normal checklist items, labelled “Suggested”.
- Adding to the shared list clears the suggestion for everyone. Adding to a family, or “No thanks”, affects only that family, and the server never tells the others.
- Two people accepting the same one for the same list create one item. Items already listed are not suggested, including under common other names, such as “raincoats”.

**When the data changes.**

- Unanswered suggestions are updated, added or removed.
- Accepted items are never changed or removed by the app. If one isn’t ticked and is no longer needed, it asks once, such as “The forecast now looks dry. Still need this?”, with Keep and Remove. Missing data never causes the question.
- Declined ones stay hidden. One that was declined on the usual weather is offered once more if the forecast supports it.

### P2-R4. Stay details

Plain text notes about each stay. Every field is optional, can be added at any time, and is not on the create trip form.

- **Fields:** address, stay name, check-in and check-out time in the stay’s local time, wifi name, wifi password, and one or more safes or keys, each with a name and a text note, such as “Front door key box: 4821”. “Add another stay” repeats them.
- Everything is saved as normal text, without encryption or extra security steps. The same sign-in and trip checks apply as for the rest of the trip.
- Every member can see, add, change and delete any field, until the trip is completed. Then the details can still be read.
- The details are never sent to a provider, an invite or the super admin.

**Display.**

- A “Your stay” row on the trip screen, such as “Beach house. Check in from 3:00 pm”, then “Beach house. Check out by 10:00 am” from the day before leaving. On a one-night stay, the arrival day still shows the check-in time.
- Tapping it opens every detail in plain view, without the empty fields. One Edit button opens all the fields on one form.
- Tapping the address, the wifi password, or a safe or key note copies it and briefly shows “Copied”. Each has a small copy icon.
- “Open in Google Maps” is a normal web link below the address.
- With several stays, there is one card for each, with the current or next first.
- The last stay’s check-out time is at the top of the return checklist, as text and not an item.

**Older trip notes.** An address or a check-in time written in the trip notes was moved to the first stay once, when this was added. Only a whole line that was clearly one of them was moved. Anything unclear stays in the notes, and so does an address that differs from the stay’s.

### Credits

The opened sections, and an opened suggestion that uses the data, show these in small text, all linked: “Weather data provided by Visual Crossing Weather”, or “Weather data by Open-Meteo.com” with “CC BY 4.0”, for whichever the days on show came from, “Powered by Geoapify” and “© OpenStreetMap contributors”.

## Phase 3 requirements

Given by the owner on Jan 1, 2027. They are built in this order, **one pull request each**, and the owner merges one before the next is started. “Organiser” means the trip admin. Ask the owner before adding any paid service. After all six, the full tests are run and every new screen is checked at phone width.

| Label | Requirement | Status |
| --- | --- | --- |
| P3-R1 | Custom expense split | Built |
| P3-R2 | Personal expenses | Built |
| P3-R3 | Receipt photos | Built |
| P3-R4 | Trip summary on the screen and as a PDF | Built |
| P3-R5 | Trip templates | Built |
| P3-R6 | “My year” report, and roles on each trip | Built |
| P3-R7 | Analytics | Built |
| P3-R8 | Privacy page and consent message | Built |

### P3-R1. Custom expense split

- The earlier splits and the default stay as they are. “Custom” is one more choice, with a switch between “%” and “Amount”. It is offered when a trip has two or more families.
- It lists all families, each with one number field. Blank means zero. With “%”, each family’s money is shown beside its name once everything adds up.
- What is left is shown as the person types, such as “20% left”, “$35.00 left” or “$5.00 too much”. Saving is possible only at exactly 100% or the full amount, and the server checks this too.
- Percentages have up to 2 decimals. Money is in whole cents. Leftover cents go one at a time, in the order families were added, to families with a share above zero.
- If the total changes later, a % split is worked out again. For an amount split, the form shows what is left or too much, and the amounts must be corrected before saving.
- Switching between “%” and “Amount” keeps what was typed in each. Editing a custom expense opens its numbers straight away.
- The split is shown in the expense list and wherever the working behind a figure is shown, such as “Custom split: Lopez 60%, Chen 40%”.
- A family added to the trip later has no share until the expense is edited.

### P3-R2. Personal expenses

So that a family can record its full cost for a trip.

- The expense form starts with a choice: “Shared” (default) or “Personal”. Choosing “Personal” shows a line below it: “Only your family sees this. It never changes what anyone owes.”
- A personal expense needs only an amount and what it was for. The split and payer options are hidden. The date is today, and can be changed with a tap.
- Only members of that family can see, add, edit or delete it, enforced by the server. Other families, the organiser and the super admin never get it, and it looks to them like an expense that does not exist.
- Personal expenses never change the shared trip cost, balances, transfers or settlements, and are not in the text message.
- In reports, “My family’s trip cost” shows three separate figures: our share of shared expenses, our personal expenses, and our total. Tapping a figure shows the expenses behind it.
- Personal expenses are listed below the shared ones, each with a “Personal” label and who added it. When there are both, a link at the top of the list goes to them.
- Changing an expense from shared to personal first warns that it will disappear for the other families and change what everyone owes. It is possible only for an expense paid by their own family, and only for someone who could already edit it.
- A personal expense can also be made shared. The form says that every family will then see it. Whoever shared it, or the organiser, can edit it from then on.
- A completed trip stays read only, including personal expenses.
- **Limit of this privacy:** members choose their own family, when joining and under “Your details”. Someone who switches to another family sees that family’s personal expenses and private checklist, and is listed under that family for everyone to see.

### P3-R3. Receipt photos

- On the add and edit expense forms, “Attach receipt” takes a photo or chooses images, up to 3 for each expense. Never required.
- The expense is saved first, and then its photos. If a photo fails, the form says that the expense is saved and how many photos were not, with “Try again” and “Finish without it”.
- The phone shrinks each photo to at most 1600 pixels on its longest side before sending it, and draws it again as a JPEG, which leaves out where it was taken. The server also removes every hidden detail.
- The server accepts only real JPEG photos of up to 3 MB. It checks what the file contains, not its name.
- A small receipt icon in the expense list, with a number when there are several. Tapping it opens the photos full screen.
- Anyone who can edit the expense can add or remove its receipts. Deleting an expense deletes its photos. If the storage does not answer, they are hidden at once, and removed the next time any photo or expense is deleted.
- All families on the trip can see receipts on shared expenses. Only the family itself can see receipts on its personal expenses. The photos follow an expense that is changed between shared and personal. The super admin does not see receipts.
- Photos are in private storage at Vercel (Blob). Each time one is opened, the server checks who is asking. There is never a public link.
- **Free limit:** 1 GB of photos and 2,000 uploads a month, with no charge. Going over locks the storage for 30 days, so the app stops taking new photos at 0.9 GB, or at 1,500 uploads in 30 days.
- Until the storage is connected, the button is hidden and everything else works. On a completed trip, receipts can be seen but not changed.

### P3-R4. Trip summary

First asked for as a PDF and by email. The owner then chose no emailing: the summary is shown on the screen, and its PDF is sent through any app.

- In reports, any member can tap “Trip summary and PDF” at any time, also on a completed trip. A panel shows the summary on the screen.
- **Two copies:** “Everyone” (shown first) has no family’s personal expenses, so it is safe to send to the group. “My family” adds that family’s own part, and only its members can get it.
- **“Send PDF”** opens the phone’s share menu, to send it through any app, such as WhatsApp. “Save PDF” downloads it. On an iPhone, saving is in the share menu, as “Save to Files”. A computer without a share menu shows only “Save PDF”.

**Content, the same on the screen and in the PDF.**

- Trip name, dates, stay address and families.
- Shared expenses: date, description, amount, payer, split and each family’s share.
- What each family paid, its share, its balance, the transfers and what has been settled.
- “Your family only”, in the family’s own copy, on a new page at the end: its share of shared expenses, its personal expenses, and its total trip cost.
- Expenses that have a receipt are marked, without the photos.
- Never wifi passwords, safe or key notes, trip notes or checklists.
- If balances are not settled, it is marked “Not final: some payments are outstanding”.
- The PDF carries the app’s branding, which the owner asked for: the logo and name in a green band at the top of the first page, and “Made with Hollyassist” with a small logo at the bottom of every page. Both link to the public website. The copy on the screen has none, because it is already inside the app.
- Clean and readable on a phone and when printed on A4.
- **Test:** the PDF matches the app’s reports, no family’s copy contains another family’s personal expenses, and the copy for everyone contains nobody’s.

### P3-R5. Trip templates

- On a trip they organise, including a completed one, the organiser can tap “Save as template” on the Trip tab and give it a name.
- **Copied:** shared checklist items for going and returning, with who is bringing them, the organiser’s own family checklist, the currency, and family names with adult and child numbers.
- **Not copied:** members, emails, other families’ private checklists, ticks, expenses, receipts, settlements, dates, trip notes, stays, wifi or safe details, weather, places, or items that came from a suggestion.
- When creating a trip, “Start from a template” is offered once the person has one. They enter a name and dates, and can untick families or checklists they do not want. “Don’t use it” goes back to an empty form.
- Families join the new trip with its own new invite link.
- A template is a separate copy, so later changes to either one do not affect the other. Deleting a template leaves the trips made from it as they are.
- Templates are private to the person who made them. They can rename or delete them with “Edit”, in the list under “Start from a template”.
- **Test:** a trip made from a template has the right items with no ticks or expenses, and contains nothing from another family’s private list.

### P3-R6. “My year” report, and roles on each trip

**Part A: “My year”.**

- One screen, opened from the trips home screen, with a year picker. A year is January to December.
- Include every trip the signed-in person joined or organised, using the figures of their own family on each trip.
- At the top: the number of trips, total shared cost, total personal cost and the combined total.
- Below, each trip in date order: name, dates, family name, status, the trip’s total for all families, our share of it with its percentage, our personal expenses and our total. Tapping a trip opens its report.
- Count a trip in the year it starts, so a trip over New Year is counted once. Say so in a small note.
- The trip’s total is its shared expenses, the same as in its report. It never includes or hints at another family’s personal expenses.
- Use our share as the cost, not what we paid up front. Settlements never count as a cost.
- If trips use different currencies, show a separate total for each and never add them together.
- Show a simple chart of cost per trip, when there are at least two to compare, with a matching table. This is the one chart the owner asked for: R7 still applies to the trip report.

**Part B: one account, organiser or member.**

- A person has one account, based on their sign-in email. Organiser or member is a role on each trip, never on the account.
- Someone who first joined through an invite can create a new trip with the same email and becomes the organiser of that trip only. They stay a normal member on trips they were invited to.
- On the home screen, label each trip “Organiser” or “Member”.
- The app already kept the role on each trip, so only the labels and the words changed. No existing trip or membership was touched.
- One server function, `canCreateTrip` in `lib/plan.ts`, decides “can this person create a trip?”. For now it always says yes. Later it will check for a subscription. No payments, prices or subscription screens are built.
- Joining a trip, adding expenses and viewing reports must never depend on a subscription.
- **Test:** a person who is a member on one trip and organiser on another has the right permissions on each; the yearly totals match each trip’s report; a trip from 28 December to 4 January; two currencies.

### P3-R7. Analytics

Asked for on Jan 2, 2027. Shows how the app is used, without learning anything about the people or their trips. Built. Only the consent message (P3-R8) can turn it on.

- **PostHog:** the public pages and the signed-in app, on its free plan. **Google Analytics:** the public website and signing up only. It never loads on signed-in, log-in or invite pages, nor on the sign-up page when somebody came from an invite, because that address holds the invite.
- Going from a public page into the app is always a fresh page load, so Google’s script isn’t there any more.
- Nothing loads or sends until the visitor accepts. With a key missing, or a tool blocked, everything else works as usual.
- PostHog gets short messages from our own code, not its script. So there is no automatic click capture, screen recording, heatmap, survey or automatic page view to turn off.
- Screens are counted by pattern, such as `/trip/[id]`, and never by their real address or title. `/super` is never counted.
- A signed-in person is known to PostHog only by the app’s random ID. Logging out or deleting the account ends that on the device.

| PostHog event | Sent once this has worked | With |
| --- | --- | --- |
| `page_viewed` | A screen opened | Its pattern |
| `signed_up` | The account was created | Came by an invite, yes or no |
| `trip_created` | The trip was saved | Number of families, first trip, first joined through an invite |
| `family_invited` | The organiser copied or sent the invite link | Number of families |
| `invite_accepted` | Somebody joined a trip | Number of families |
| `checklist_item_added` | An item was saved. The common items count as one | Shared or personal |
| `expense_added` | A new expense was saved | Shared or personal, kind of split, receipt yes or no, number of families |
| `trip_settled` | A payment was marked and nobody owes anything any more | Number of families |
| `trip_summary_downloaded` | The PDF was saved or sent | Nothing |

- **Google Analytics events:** page views of public pages, `hero_button_clicked`, and `sign_up`. Google’s script also adds its own `first_visit`, `session_start` and `user_engagement`, which can’t be turned off.
- **Never sent to either:** names, emails, phone numbers, trip or family names, destinations, addresses, amounts, notes, receipts, checklist text, wifi or safe codes, invite links or tokens. Google gets only the name of the site somebody came from, never that page’s address.
- **Test:** nothing is sent before consent or after declining; an invite link never appears in any request; Google Analytics sends nothing in the signed-in app; the app works with both tools blocked.

### P3-R8. Privacy page and consent message

Asked for on Jan 2, 2027. Built.

- **Consent message.** A small bar at the bottom of the website and the app, on phones and laptops: “We use analytics to see how the app is used and improve it. We never send your expenses, names or trip details.” It has “No thanks” and “Accept”, which look the same, and a Privacy link. It never blocks the page or hides its end, and never takes the keyboard’s focus by itself. It doesn’t appear on `/super`, or where neither tool is set up.
- The answer is remembered on that device. “Analytics settings” in the website’s footer, on the privacy page and under “Your account” opens the bar again and shows the current answer.
- Saying no later stops both tools at once, also in other open tabs, and clears Google’s cookies and the random ID.
- **Privacy page.** `/privacy` is linked from the footer, the sign-up page and the consent message. It says only what the app really does: what is kept, why, where, who sees it, for how long, and how to ask for access, correction or deletion. It names PostHog and Google Analytics, what each receives, and links to their policies. **When the app starts to store or send something new, change this page in the same pull request.**
- The owner chose these details for it: the name Hollyassist, which isn’t a registered business or a trademark; the address in `site/config.ts`; and PostHog’s **EU** region. In Google Analytics, enhanced measurement, Google signals, ad personalisation, and granular location and device data are all off.
- Analytics details are kept for no longer than about a year, by the owner’s choice: PostHog’s free plan keeps them for one year, which can’t be changed, and Google Analytics is set to **2 months**, because its only other choice is 14. The privacy page says both, so change it if either changes.
- **Test:** accept, decline and change of mind, at phone width, with keyboard and screen reader.
- **Next, with the owner,** one step at a time: check the live site in PostHog’s Activity page and Google Analytics’ Realtime report. Then one PostHog dashboard: a funnel of `signed_up`, `trip_created`, `family_invited`, `expense_added` and `trip_settled`; new trips each week; people who create a second trip; and invited people who later create their own trip (`invite_accepted`, then `trip_created`). Finish by explaining in plain language how to read each chart.

## Calculation rules

- **Family balance** = expenses paid − share of expenses + settlements sent − settlements received. A positive balance is owed to the family, and a negative one is what it owes. All balances on a trip add up to zero.
- **Cost per family** is its share of the expenses, not the amount it happened to pay. Settlements never change the trip cost.
- **Headcount** is adults plus children, and a child counts as one full person.
- **Rounding:** store money as whole pence or cents, never as decimals. Give leftover pence one at a time to families in the order they were added, so shares always add up to the expense. A family with no part in the expense never gets a leftover penny. For example, 100.00 between three families is 33.34, 33.33 and 33.33.
- **Custom splits:** the percentages are saved with the shares, so changing the total works the shares out again. Leftover cents go only to families with a share above zero.
- **A family’s full trip cost** = its share of shared expenses + its personal expenses. Personal expenses are in no other calculation.
- **Headcount changes:** save the calculated shares with each expense. A later headcount change affects new expenses only, unless an old expense is opened and saved again.
- **Paid too much:** a family has overpaid when its balance is positive only because of what it sent in settlements. A family that is owed money because it paid for expenses is still shown as owed.
- **Transfers:** repeatedly match the family that owes most with the family owed most, until every balance is zero.

### Worked example to use as a test

Family A has 4 people, Family B has 2 and Family C has 3.

| Expense | Amount | Paid by | Split | A’s share | B’s share | C’s share |
| --- | --- | --- | --- | --- | --- | --- |
| Cottage | 900.00 | A | Equally, all families | 300.00 | 300.00 | 300.00 |
| Groceries | 180.00 | B | Per person, all families | 80.00 | 40.00 | 60.00 |
| Boat trip | 120.00 | C | Equally, B and C only | 0.00 | 60.00 | 60.00 |

| Family | Paid | Cost | Balance |
| --- | --- | --- | --- |
| A | 900.00 | 380.00 | +520.00 |
| B | 180.00 | 400.00 | −220.00 |
| C | 120.00 | 420.00 | −300.00 |

The trip costs 1,200.00. The transfers are C pays A 300.00, then B pays A 220.00. After C’s transfer is marked settled, only B’s 220.00 remains.

## Technical requirements

- **Platform:** a responsive React web app in TypeScript, designed for phones first and usable on a laptop.
- **Data:** a hosted PostgreSQL database, so data survives restarts and new releases. The browser only remembers who the member is.
- **Hosting:** Vercel’s free plan, with a free Neon database, which sleeps between visits and wakes by itself. Vercel’s free plan is for personal, non-commercial use, so a commercial launch needs its paid plan. The steps are in [docs/DEPLOY.md](docs/DEPLOY.md).
- **Access checks:** every read and write goes through the server, which checks the member’s trip and family.
- **Updates:** refresh when the app regains focus and every 15 seconds while open, so families see each other’s changes.
- **Poor signal:** if saving fails, say so and keep what the person typed.
- **Ready for a mobile app:** keep the split, balance and transfer calculations in a separate module with no screen code, so React Native can reuse it. Until then, the app can be added to a phone’s home screen (J9).
- **Not in this version:** mobile numbers and text messages, signing in with Google or Facebook, payments inside the app, several currencies in one trip, notifications and full offline use.

### Limits

| What | Limit |
| --- | --- |
| Names of trips, families, people, checklist items, expenses, stays, wifi, and safes or keys | 60 characters |
| Address, wifi password, and a safe or key note | 200 characters |
| Trip notes | 2,000 characters |
| Templates for each person | 30 |
| Contact messages | 10 to 4,000 characters, 5 in 15 minutes from one connection, 5 a day from one address, 60 a day from everyone |
| Stays on a trip, and safes or keys for a stay | 10 and 20 |
| Password | At least 8 characters |
| Emailed codes | 5 in 15 minutes and 10 a day for one address, 300 a day for everyone, and 5 tries for each code |
| Log-in tries | 10 in 15 minutes for one address |
| Address searches | 120 an hour for each person, 2,000 a day for everyone |

## Known gaps

These are not mistakes. Nobody has asked for them, and the app cannot do them yet.

- A member cannot leave one trip or be removed from it, and a trip cannot be deleted. Deleting the whole account does both (J11).
- The trip admin cannot hand the role to someone else, except by deleting their account (J11), and there is one admin for each trip.
- The invite link cannot be replaced with a new one.
- An account’s email address cannot be changed. Somebody who can’t log in may ask for their account to be deleted with the contact form, and the owner then needs help to do it, because `/super` is read only.
- Shop hours use the 24-hour clock, such as 08:00–18:00, while check-in and check-out times use am and pm.
- The summary PDF can show names in Latin, Greek, Cyrillic and Devanagari (Hindi) letters. Other alphabets, such as Chinese and Arabic, show as empty boxes, and emoji are left out.
- Nothing is saved without a signal. What was typed stays on the screen to try again.
- The automatic tests and browser checks don’t cover real iPhones and Android phones. The owner’s own testing does.

## Suggested additions

A1 to A4, A6, A8, A9 and A11 are built, and are now requirements above. The rest are not built yet.

| ID | Addition | Why it helps | When |
| --- | --- | --- | --- |
| A1 | Starter checklist: add common items such as passports, chargers and medicines in one tap | Saves typing before the first trip | Built: C7 |
| A2 | “Who is bringing it”: assign a shared item to a family | Stops two families bringing the same thing | Built: C8 |
| A3 | Share the settlement summary as a text message | Families can settle without opening the app | Built: R10 |
| A4 | Trip notes: booking reference and general notes | Everyone has the key details in one place | Built: T5 |
| A5 | Expense categories, such as food, travel and stay | Shows where the money went | Next |
| A6 | Copy a checklist from an earlier trip | Pays off from the second trip | Built: P3-R5 |
| A7 | Export expenses to a spreadsheet file | Gives you a backup outside the app | Next |
| A8 | Receipt photos | Helps when an amount is questioned | Built: P3-R3 |
| A9 | Uneven splits by exact amount or percentage | Covers unusual expenses | Built: P3-R1 |
| A10 | Several currencies, notifications, offline use | Useful abroad, but slow to build well | Later |
| A11 | Account deletion and privacy controls | Needed before any commercial launch, and by the app stores. Google Play also asks for a web page about it, which is `/help/delete-account` | Built: J11 |
| A12 | Sign in with Google or Facebook | One tap, with no password to remember | Later |
| A13 | Apple and Android app store versions, by wrapping this app | People can find and install it from the stores | Later |
| A14 | The stores’ own rating pop-up (`requestReview` from Apple, the In-App Review API from Google). Ask once a trip is settled up, at most once for each trip and about 4 months apart. Never ask first whether the person is happy, never open it from a button, never offer a reward, and never say that someone has or hasn’t rated, because the stores don’t tell the app. A “Rate Hollyassist” link may open the store page instead | Ratings help people find and trust the app. The stores decide whether the pop-up really appears, and Apple shows it at most 3 times in 365 days | With A13, because the pop-up doesn’t work on a website |

## Build order

| Step | What it added | Status |
| --- | --- | --- |
| Prompt 1 | Trips and invites | Done |
| Prompt 2 | Checklists | Done |
| Prompt 3 | Expenses and settling up | Done |
| Prompt 4 | Reports, completing a trip and super admin | Done |
| Asked for later | Accounts with a confirmed email address (J6 to J8) | Done |
| Asked for later | Add to Home Screen and the app icon (J9) | Done |
| Prompt 5 | Starter checklist, who is bringing it, sending who pays whom, and trip notes (A1 to A4) | Done |
| Asked for later | Kids only and direct expenses (E2), settling a different amount (R5), and one simple summary in place of the charts (R6, R7) | Done |
| Phase 2 | Stays, providers and saved lookups | Done |
| Phase 2 | Season, usual weather and forecast (P2-R1) | Done |
| Phase 2 | Groceries, gas stations and restaurants nearby (P2-R2) | Done |
| Asked for later | Uncrowded trip screen, with details in panels (F5) | Done |
| Phase 2 | Checklist suggestions (P2-R3) | Done |
| Phase 2 | Stay details (P2-R4) | Done |
| Phase 3 | Custom expense split (P3-R1) | Done |
| Phase 3 | Personal expenses (P3-R2) | Done |
| Phase 3 | Receipt photos (P3-R3) | Done |
| Phase 3 | Trip summary on the screen and as a PDF (P3-R4) | Done |
| Phase 3 | Trip templates (P3-R5) | Done |
| Phase 3 | “My year” and roles on each trip (P3-R6) | Done |
| Asked for later | Public website (W1 to W11) | Done |
| Asked for later | Deleting an account (J11, A11) | Done |
| Phase 3 | Analytics (P3-R7) | Done |
| Phase 3 | Privacy page and consent message (P3-R8) | Done |

The first five prompts are kept below as a record of what was asked at the time. Later requests, including phases 2 and 3, were written straight into the requirements above. The requirements above have changed since, so follow those where they differ.

### Prompt 1: trips and invites

```
Read REQUIREMENTS.md in full. Build only T1 to T3 and J1 to J5, keeping every form to F1 to F4 and following the technical requirements. Set up the database so later steps can add checklists, expenses and settlements. Ask me before choosing any paid service. Then put the app online and give me the URL.
Done when: I create a trip with two families, open the invite link on a second phone, join the other family, and both phones still show the trip after a refresh.
```

### Prompt 2: checklists

```
Using REQUIREMENTS.md, build C1 to C6, keeping every form to F1 to F4. Keep everything already working. Add a test that a member of one family cannot read or change another family's private items through the server.
Done when: a shared item appears on both phones, a private item appears only for its own family, an item marked for return can be ticked separately for going and returning, and an item added in the return checklist appears only there.
```

### Prompt 3: expenses and settling up

```
Using REQUIREMENTS.md, build E1 to E4 and R3 to R5, keeping every form to F1 to F4. Show R3 to R5 as plain figures for now; charts come in the next prompt. Put the calculations in their own module and follow the calculation rules exactly. Use the worked example and the 100.00 rounding example as automated tests.
Done when: the tests pass, an everyday expense needs only an amount and what it was for, and entering the worked example in the app shows C pays A 300.00 and B pays A 220.00.
```

### Prompt 4: reports, completing a trip and super admin

```
Using REQUIREMENTS.md, build R1, R2, R6 to R9, T4 and S1 to S3. The server must refuse every change to a completed trip, not just hide the buttons.
Done when: the summary charts and the lists all match the worked example, tapping a figure shows the expenses behind it, a completed trip cannot be changed until the admin reopens it, and the super admin page lists all trips without showing private checklists.
```

### Prompt 5: additions

```
Using the suggested additions in REQUIREMENTS.md, build A1, A2, A3 and A4. Keep each one simple, make any new information optional so the forms in F1 stay as short as they are, and do not change how existing features work. Then test the whole app at phone width and fix anything that is hard to tap or read.
```
