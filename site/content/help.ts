// The help centre. Each article becomes a page of its own at /help/<slug>, and is searched on the reader's device.
// **Bold** marks words that are on a button or a screen, and [words](link) is a link.

export type Block = string | { heading: string } | { steps: string[] } | { list: string[] } | { tip: string };
export type Article = { slug: string; title: string; category: string; summary: string; keywords: string; body: Block[] };

export const CATEGORIES = ["Getting started", "Planning and packing", "Expenses", "Reports", "Account and privacy"];

export const ARTICLES: Article[] = [
  {
    slug: "create-a-trip", category: "Getting started", title: "Create your first trip",
    summary: "Set up a trip with its dates, your family and where you’re staying.",
    keywords: "start new begin organiser make holiday currency dates",
    body: [
      "You need a free account first. [Sign up](/signup) with your email address, type in the code we send you, and choose a password.",
      { steps: [
        "On **My trips**, tap **Create a trip**.",
        "Enter the trip’s name and its start and end dates.",
        "If you know where you’re staying, start typing the address and tap the right one. You can also leave this for later.",
        "Check your own name and your family’s name.",
        "The line below shows the currency and how many adults and children you have. Tap **Change** if it isn’t right.",
        "Tap **Create trip**.",
      ] },
      "You’re now the organiser of this trip. Next, [add the other families and invite them](/help/invite-families).",
    ],
  },
  {
    slug: "invite-families", category: "Getting started", title: "Add families and invite people",
    summary: "Add each family, then send one link to everybody.",
    keywords: "join link share whatsapp member group friends add people",
    body: [
      "Only the organiser can add families and see the invite link.",
      { steps: [
        "Open the trip and tap **Families**.",
        "Tap **Add a family**, and enter its name and how many adults and children it has. Do this for each family.",
        "Go back to the trip and tap **Invite people**.",
        "Share the link in your group chat, or copy it.",
      ] },
      "Everyone uses the same link. Each person opens it, logs in or creates an account, taps their family and then **Join trip**. Several people from one family can join.",
      { tip: "Anyone with the link can join the trip, so send it only to people who are coming." },
    ],
  },
  {
    slug: "join-a-trip", category: "Getting started", title: "Join a trip you’ve been invited to",
    summary: "Open the link, pick your family, and you’re in.",
    keywords: "invite link accept code family missing not listed",
    body: [
      { steps: [
        "Open the invite link you were sent.",
        "Log in, or create a free account.",
        "Check your name and tap your family.",
        "Tap **Join trip**.",
      ] },
      { heading: "My family isn’t listed" },
      "Ask the organiser to add it, then open the link again.",
      { heading: "It says the trip is complete" },
      "Nobody new can join a completed trip. The organiser can reopen it.",
    ],
  },
  {
    slug: "add-to-home-screen", category: "Getting started", title: "Add Hollyassist to your home screen",
    summary: "Get an icon that opens Hollyassist full screen, like an app.",
    keywords: "install app iphone android icon download store apple google play pwa",
    body: [
      "Hollyassist isn’t in the app stores yet, but you can add it to your phone in a few taps.",
      { heading: "iPhone and iPad" },
      { steps: ["Open Hollyassist in Safari.", "Tap **Share**. If you can’t see it, tap **•••** first.", "Scroll down and tap **Add to Home Screen**, then **Add**."] },
      { heading: "Android" },
      { steps: ["Open Hollyassist in Chrome.", "Tap the menu, **⋮**.", "Tap **Add to Home screen** or **Install app**, then follow the prompt."] },
      { tip: "The first time you open it from the icon, you may need to log in once more." },
    ],
  },
  {
    slug: "checklists", category: "Planning and packing", title: "Use shared and private checklists",
    summary: "Add items, tick them off, and say who’s bringing what.",
    keywords: "packing list item tick private family shared bring suggestion starter",
    body: [
      "Open the **Checklist** tab and type an item in the box at the top. Every family on the trip sees it, and anyone can tick it.",
      { heading: "Keep an item private" },
      "Change who can see it to your own family before you add it. Other families never receive your private items, and neither does the organiser.",
      { heading: "Say who is bringing it" },
      "Tap **Edit** beside a shared item, then tap the family. Its name shows under the item for everybody.",
      { heading: "Suggestions" },
      "If you’ve added where you’re staying, the app may suggest items for the weather and the places nearby. Add the ones you want and dismiss the rest.",
    ],
  },
  {
    slug: "return-checklist", category: "Planning and packing", title: "Make a list for going home",
    summary: "Keep track of what has to come back, and the jobs before check-out.",
    keywords: "returning leaving check-out clean bins dishwasher back",
    body: [
      "On the **Checklist** tab, tap **Returning**. From the day before the trip ends, this list is shown first.",
      { list: [
        "To add something that only matters when you leave, such as putting the bins out, add it while you’re on **Returning**.",
        "To check that something comes home again, switch on **Also check when returning** when you add or edit it on **Going**.",
      ] },
      "An item on both lists has two separate ticks, one for each way.",
    ],
  },
  {
    slug: "stay-and-weather", category: "Planning and packing", title: "Add your stay, weather and nearby places",
    summary: "Save the address once, and every family gets the details.",
    keywords: "address wifi password key code safe check-in forecast groceries gas restaurant hours",
    body: [
      { steps: [
        "Open the trip and tap **Your stay**.",
        "Start typing the address, and tap the right one.",
        "Add check-in and check-out times, the wifi and any key codes you want the group to have.",
      ] },
      "**Weather** first shows what it’s usually like on your dates. The forecast takes over, day by day, once the trip is about two weeks away.",
      "**Nearby** lists the closest groceries, gas stations and restaurants. If a place’s opening hours aren’t listed, it says so.",
      { tip: "Everyone who has joined the trip can read the wifi and key codes. Don’t put anything there that you wouldn’t tell the whole group." },
    ],
  },
  {
    slug: "trip-templates", category: "Planning and packing", title: "Save a trip as a template",
    summary: "Reuse the same families and checklists next time.",
    keywords: "copy reuse repeat again next year duplicate",
    body: [
      "On a trip you organise, tap **Save as template** and give it a name. It works on completed trips too.",
      "Next time, tap **Create a trip**, then **Start from a template**. Untick any family or checklist you don’t want.",
      "A template copies the families, the currency, the shared checklist and your own family’s checklist. It never copies people, ticks, expenses, dates or stay details. Only you can see your templates.",
    ],
  },
  {
    slug: "add-an-expense", category: "Expenses", title: "Add and split an expense",
    summary: "Enter the amount and what it was for, then choose the split.",
    keywords: "cost bill pay split equal per person kids percentage custom paid wrong edit delete",
    body: [
      { steps: [
        "Open the **Expenses** tab and tap **Add an expense**.",
        "Enter the amount and what it was for.",
        "It’s set to paid by you, today, split equally between all families. Tap the line to change any of that.",
        "Check each family’s share, then save.",
      ] },
      { heading: "The ways to split" },
      { list: [
        "**Equally**, between all the families or only some of them.",
        "**Per person**, so a bigger family pays more.",
        "**Kids only**, for things like ski lessons.",
        "**One person**, when you paid for somebody else.",
        "**Custom**, with a percentage or an amount for each family.",
      ] },
      { heading: "Fix a mistake" },
      "Tap **Edit** beside the expense. The person who added it and the organiser can change or delete it, and the balances update at once.",
    ],
  },
  {
    slug: "receipts", category: "Expenses", title: "Attach a receipt photo",
    summary: "Keep up to three photos with each expense.",
    keywords: "picture camera upload bill proof image",
    body: [
      "When you add or edit an expense, tap **Attach receipt**. Take a photo or choose one from your phone. You can add up to three.",
      "Everyone on the trip can open the receipts on shared expenses. Receipts on your personal expenses are only for your own family.",
      "We remove the hidden details that phones store in photos, such as where they were taken.",
    ],
  },
  {
    slug: "personal-expenses", category: "Expenses", title: "Record your family’s personal expenses",
    summary: "Track what you spent on yourselves, without sharing it.",
    keywords: "private own souvenir hidden secret family only",
    body: [
      "When you add an expense, tap **Personal**. It counts towards your own family’s trip cost and nothing else.",
      "Other families can’t see it, and neither can the organiser. It never changes what anyone owes.",
      "You’ll find the full figure under **My family’s trip cost** on the **Reports** tab.",
    ],
  },
  {
    slug: "settle-up", category: "Reports", title: "See who owes whom and settle up",
    summary: "Read the report, pay each other, and mark it as done.",
    keywords: "owe debt balance pay transfer settled undo overpaid money back",
    body: [
      "The **Reports** tab shows the trip total, what each family cost and paid, and the payments that settle everything. Tap a figure to see the expenses behind it.",
      { steps: [
        "Under **Settle up**, find the payment that involves your family.",
        "Pay the other family however you like. Hollyassist doesn’t move money.",
        "Mark the payment as settled. If you paid a different amount, enter that instead.",
      ] },
      "Either family in a payment, or the organiser, can mark it and undo it.",
      { heading: "Why am I paying someone I didn’t borrow from?" },
      "The app keeps the number of payments small. If you owe one family and they owe another, you may be asked to pay the last one directly. Everybody still ends up even.",
    ],
  },
  {
    slug: "trip-summary-pdf", category: "Reports", title: "Send a trip summary as a PDF",
    summary: "Share the full list of expenses, even with people who don’t use the app.",
    keywords: "export download print share report whatsapp file",
    body: [
      { steps: [
        "On the **Reports** tab, tap **Trip summary and PDF**.",
        "Choose **Everyone** or **My family**.",
        "Tap **Send PDF** to share it through another app, or **Save PDF** to keep it.",
      ] },
      "The copy for **Everyone** leaves out all personal expenses, so it’s safe to send to the group. **My family** adds your own. Neither copy contains wifi passwords, key codes, notes or checklists.",
    ],
  },
  {
    slug: "my-year", category: "Reports", title: "See what a year of trips cost",
    summary: "Add up your family’s share across every trip.",
    keywords: "annual total yearly chart history spend",
    body: [
      "On **My trips**, tap **My year**. Use the arrows to change the year.",
      "For each trip you’ll see the whole trip’s total, your family’s share, your personal expenses and your total. Trips in different currencies are added up separately.",
      "A trip counts in the year it starts, so a New Year trip is counted once.",
    ],
  },
  {
    slug: "finish-a-trip", category: "Reports", title: "Finish or reopen a trip",
    summary: "Lock the trip once everyone has settled.",
    keywords: "complete close end done lock archive reopen",
    body: [
      "When everyone has settled, the organiser can open the trip and tap **Finish the trip**. Everybody can still read it, but nobody can change it. If money is still owed, you’ll be warned first.",
      "To change something later, the organiser can tap **Reopen the trip**.",
    ],
  },
  {
    slug: "password-and-codes", category: "Account and privacy", title: "Forgotten password or missing code",
    summary: "Set a new password, and what to do if the email doesn’t arrive.",
    keywords: "login log in sign in reset email otp 6-digit spam junk can't access",
    body: [
      { heading: "I forgot my password" },
      { steps: ["On the log-in screen, tap **Forgot password?**", "Enter your email address, and we’ll send you a 6-digit code.", "Enter the code and choose a new password. This logs out your other devices."] },
      { heading: "The code hasn’t arrived" },
      { list: ["Give it a minute, and look in junk or spam.", "Check the address for typing mistakes. Tap **Edit email** to correct it.", "Tap **New code**. Only the latest code works, and it lasts 15 minutes."] },
      "Still stuck? [Contact us](/contact).",
    ],
  },
  {
    slug: "delete-account", category: "Account and privacy", title: "Delete your account",
    summary: "How to delete your account, what goes and what stays.",
    keywords: "remove erase close cancel leave data gdpr unsubscribe",
    body: [
      { steps: [
        "On **My trips**, scroll down to **Your account** and tap **Delete account**.",
        "Read what will happen to each of your trips.",
        "Enter your password and tap **Delete my account**.",
      ] },
      "It happens at once and can’t be undone. You’re logged out on every device.",
      { heading: "Deleted for good" },
      { list: [
        "Your login, email address, name and templates.",
        "Any trip that nobody else has joined, with everything in it and its receipt photos.",
        "Your private checklist and personal expenses on other trips, unless someone else in your family still uses the trip.",
      ] },
      { heading: "Kept for the others on your trips" },
      { list: [
        "Shared expenses, receipts, payments, checklist items, notes and stay details, so that everyone’s totals stay right. Your own name is replaced with “Former member”. Your family’s name stays.",
        "Trips you organise. The person who joined first after you becomes the organiser.",
      ] },
      { tip: "Settle up first, and save any trip summary you want to keep." },
      "Can’t log in? [Set a new password](/help/password-and-codes), or [send us a message](/contact) from the email address on your account and we’ll delete it for you.",
    ],
  },
  {
    slug: "who-can-see-what", category: "Account and privacy", title: "Who can see what on a trip",
    summary: "What’s shared with everyone, and what stays in your family.",
    keywords: "privacy private security data visible organiser permissions safe",
    body: [
      { heading: "Everyone who has joined the trip" },
      { list: ["The families and the names of the people in them, but never their email addresses.", "Shared checklist items, shared expenses and their receipts.", "The reports, stay details and trip notes."] },
      { heading: "Only your own family" },
      { list: ["Your private checklist.", "Your personal expenses and their receipts."] },
      { heading: "Only the organiser" },
      { list: ["The invite link, and the buttons to edit, finish or reopen the trip."] },
      "The [privacy policy](/privacy) explains what we store and what the people who run Hollyassist can see.",
    ],
  },
];

export const article = (slug: string) => ARTICLES.find((a) => a.slug === slug);

const plain = (block: Block) => (typeof block === "string" ? block : Object.values(block).flat().join(" ")).replace(/\*\*|\]\([^)]*\)|\[/g, "");
const simple = (text: string) => text.toLowerCase().replace(/[’']/g, "").normalize("NFKD").replace(/[^a-z0-9 ]+/g, " ");

const INDEX = ARTICLES.map((a) => ({
  article: a,
  parts: [[simple(a.title), 10], [simple(a.keywords), 6], [simple(a.summary), 4], [simple(a.body.map(plain).join(" ")), 1]] as [string, number][],
}));
const SMALL_WORDS = new Set("a an the i my me we to of for in on is it do does how can what with and or".split(" "));

/** Best match first. Every word typed must be somewhere in the article, and the start of a word is enough. */
export function search(typed: string): Article[] {
  const all = simple(typed).split(" ").filter(Boolean);
  const words = all.filter((w) => !SMALL_WORDS.has(w));
  if (!words.length) return [];
  return INDEX.map(({ article: a, parts }) => {
    const scores = words.map((w) => Math.max(...parts.map(([text, worth]) => (` ${text}`.includes(` ${w}`) ? worth : 0))));
    return { a, score: scores.includes(0) ? 0 : scores.reduce((sum, s) => sum + s, 0) };
  }).filter((r) => r.score).sort((x, y) => y.score - x.score).map((r) => r.a);
}
