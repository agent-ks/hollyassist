# Putting Hollyassist online

Everything here uses free plans. Button names on these sites change now and then, so look for the closest match.

**Already online?** Merging a pull request is all you need (step 10). The other steps are for setting up from the start, or
for changing a setting.

## 1. Check that the repository is public

Vercel's free (Hobby) plan does not deploy **private** repositories that belong to a GitHub **organization**, and
`agent-ks` is an organization. The repository is public, so nothing more is needed.

Anyone can read a public repository, so never put the database address or any password in a file, pull request or
comment. To make the repository private again, first move it to a personal GitHub account
(**Settings → Danger Zone → Transfer**), and from then on merge pull requests with **Create a merge commit**.

## 2. Create the project on Vercel

1. Go to <https://vercel.com/signup>, choose the **Hobby** plan for personal use, and click **Continue with GitHub**.
2. Click **Add New…**, then **Project**.
3. If the repository isn't listed, click the link to adjust GitHub permissions, choose **agent-ks** and allow
   `hollyassist`.
4. Click **Import** beside `hollyassist`. Change no settings, and click **Deploy**.
5. **This first attempt will fail**, because the settings are missing. That is expected: steps 3 to 5 add them.

## 3. Add the free Neon database

1. Open the `hollyassist` project in Vercel and click **Storage**.
2. Click **Create Database**, choose **Neon**, and accept the terms if asked.
3. Choose the **Sydney, Australia** region and the **Free** plan, then create it.
4. When asked to connect it to a project, choose `hollyassist`. Tick **Production** only, and leave any
   "custom prefix" box empty.
5. In the project, open **Settings**, then **Environment Variables**, and check that `DATABASE_URL` is listed. You never
   need to copy or share its value.

If the build still says "DATABASE_URL is not set" after redeploying, the database isn't connected to the project. Open
**Storage**, click the database, then **Connect Project**, and check the environment and prefix as above. A longer name
such as `STORAGE_DATABASE_URL` means that a prefix was added: disconnect it and connect again without one.

Not in or near Australia? Pick the Neon region nearest you, and ask Claude to change `syd1` in `vercel.json` to match.

## 4. Set the super admin passcode

The super admin page lists every trip. It stays locked until you add a passcode in Vercel.

1. Make up a passcode of **at least 12 characters** that you use nowhere else. A password manager can create one, or join
   four or five unrelated words. Save it in your password manager.
2. In Vercel, open the **hollyassist** project, then **Settings → Environment Variables**, and add a new one.
3. For the name (or key), type `SUPER_ADMIN_PASSCODE`.
4. For the value, type your passcode.
5. Choose **Production** only. If there is a **Sensitive** switch, turn it on.
6. Click **Save**.

It works once the app has been deployed again, which is step 8. Then open your app's address with `/super` at the end, and
enter the passcode.

You stay signed in on that device for 12 hours. After 10 wrong tries, wait 15 minutes. To change the passcode, edit the
same setting and redeploy, which also signs out every device. Never write the passcode in GitHub, because the repository
is public.

## 5. Set up the email that sends codes

New accounts and forgotten passwords use a 6-digit code sent by email. The app sends it from a Gmail address, which is
free. **Without this step, new versions won't go online:** the build stops, and the version already online stays.

**Create the mailbox**

1. Create a new Gmail account just for the app at <https://accounts.google.com/signup>. Don't use your own: families will
   see this address as the sender, and Vercel will hold a password for it.
2. While signed in to the new account, open <https://myaccount.google.com/security> and turn on **2-Step Verification**.
3. Open <https://myaccount.google.com/apppasswords>. For the app name, type `Hollyassist`, then click **Create**.
4. Google shows a 16-letter password once. Keep that window open for the next part.

If Google says app passwords aren't available, check that 2-Step Verification is on, then try again.

**Add it to Vercel**

1. In Vercel, open the **hollyassist** project, then **Settings → Environment Variables**.
2. Add `EMAIL_ADDRESS`, with the new Gmail address as its value. Choose **Production** only, then **Save**.
3. Add `EMAIL_APP_PASSWORD`, with the 16-letter password as its value. Spaces don't matter. Choose **Production** only,
   turn on **Sensitive** if offered, then **Save**.

Never write the app password in GitHub. Changing that Google account's password cancels it, so you would need to make a
new one.

The app sends at most 300 codes a day, and at most 10 a day to one address.

## 6. Set up address search and places

Geoapify finds addresses and the places near them. Its free plan needs no card and allows 3,000 credits a day, which is
far more than a few families use. Without this step everything else still works, but an address can only be saved as
typed, without weather or places.

**Get the key**

1. Go to <https://myprojects.geoapify.com> and sign up with an email address, or with Google or GitHub.
2. Click **Create project** and call it `Hollyassist`.
3. Open the project, then its **API keys** tab. One key is already there. Copy it.
4. Leave the key's restrictions empty. Vercel's addresses change, so restricting the key would block the app.

**Add it to Vercel**

1. In Vercel, open the **hollyassist** project, then **Settings → Environment Variables**.
2. Add `GEOAPIFY_API_KEY`, with the key as its value.
3. Choose **Production** only, turn on **Sensitive** if offered, then **Save**.
4. Deploy again, as in step 8. The build log should say "Geoapify key works."

Never write the key in GitHub. If it is ever seen by someone else, make a new one in Geoapify, save it in Vercel, deploy
again, and then remove the old one.

**Set up the weather**

Visual Crossing's free plan allows 1,000 records a day, and may be used by an app that sells something. A new week-long stay
uses about 65 records, and each forecast update uses 1. Without this key, the app works but can't look up any weather.

Past the limit, Visual Crossing refuses calls for a while. Saved weather stays on the screen, and new stays say that the
weather couldn't be loaded. Paying is a separate choice: their "Metered" plan was US$0.0001 a record after the first 1,000
each day, in January 2027. Check whether it has a monthly minimum before choosing it.

1. Go to <https://www.visualcrossing.com/sign-up> and create a free account. Don't add a card or choose a paid plan, so that
   it can't charge you. Make only one account, because their terms don't allow more.
2. Open your **Account** page and copy the **Key**.
3. In Vercel, open the **hollyassist** project, then **Settings → Environment Variables**.
4. Add `VISUAL_CROSSING_API_KEY`, with the key as its value. Choose **Production** only, turn on **Sensitive** if offered,
   then **Save**.
5. Deploy again, as in step 8. The build log should say "Weather key works."

## 7. Set up storage for receipt photos

Photos are kept in Vercel's own file storage, called **Blob**. It is free on your plan and never charges you. It
includes 1 GB of photos, which is roughly 3,000 receipts, and 2,000 uploads a month. Going over would lock the storage for
30 days, so the app stops taking new photos a little before that. Without this step everything else still works, and
the **Attach receipt** button is hidden.

1. Open the **hollyassist** project in Vercel and click **Storage**.
2. Click **Create Database** (or **Create Storage**), choose **Blob**, then **Continue**.
3. Set the access to **Private**. This can't be changed later, and the app's photos won't save in a public store.
4. Call it `hollyassist-receipts`. If asked for a region, choose **Sydney**, then create it.
5. If asked to connect it to a project, choose `hollyassist` and tick **Production** only. Leave any "custom prefix" box
   empty. If it doesn't ask, open the new store, then **Projects**, then **Connect Project**.
6. Open the project's **Settings → Environment Variables** and check that `BLOB_STORE_ID` is listed. You never need to copy
   its value.
7. Deploy again, as in step 8. The build log should say "Receipt photo storage is connected."

Vercel sometimes renames its buttons. If yours look different, send Claude a screenshot.

## Set up analytics

Optional. It shows how many people use the app and where they stop. Nothing is sent until a visitor accepts it.

**PostHog** (the website and the app)

1. Create a free account at <https://posthog.com>. Don't add a card. Choose the data region with care: an account belongs to
   one region, and moving later means a new account.
2. Create one project. In its settings, turn **session recordings**, **autocapture**, **heatmaps** and **surveys** off, and turn
   **Discard client IP data** on.
3. In the project's settings, copy the **project key** (it starts with `phc_`). Never use a *personal* API key (`phx_`).

**Google Analytics** (public pages only)

1. At <https://analytics.google.com>, create an account and a property with the Brisbane time zone and Australian dollars.
2. Add a **Web** data stream for the address of the live site, with **Enhanced measurement** turned off.
3. Leave **Google signals**, ads personalisation, and **granular location and device data** off. In **Admin**, **Data retention**, choose **2 months** and turn **Reset user data on new activity** off, because the privacy page says two months. Copy the **Measurement ID**, which starts with `G-`.

**In Vercel**, open the **hollyassist** project, then **Settings → Environment Variables**. Add these for **Production** only, as
**Config** and not Secret, because Vercel refuses a Secret whose name starts with `NEXT_PUBLIC_`:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY` | The project key |
| `NEXT_PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` or `https://eu.i.posthog.com`, for your region |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | The Measurement ID |

These three are not secrets: every visitor's browser receives them. Deploy again (step 8) for them to start working. The log
should say "PostHog settings look right." and "Google Analytics setting looks right."

## 8. Deploy again

1. Open **Deployments**, click the **…** menu beside the newest one, then **Redeploy**.
2. Wait for **Ready**. The build log should say "Email settings work.", "Geoapify key works." and "Database is up to date."
3. On the project's overview page, find the address under **Domains**, such as `hollyassist-umber.vercel.app`.

**Always open and share the app from that address.** Vercel also makes longer addresses for each deployment; those ask
visitors to sign in to Vercel, so an invite link copied from one won't work for the other families.

**Do this again whenever you change a setting.** Vercel uses a new or changed setting only in deployments started after
you save it.

If the build fails, the version already online stays in place. Open the failed deployment and look for one of these in its
log:

| The log says | What to do |
| --- | --- |
| "EMAIL_ADDRESS and EMAIL_APP_PASSWORD must both be set" | Add both, as in step 5, for **Production** |
| "The mailbox refused EMAIL_ADDRESS or EMAIL_APP_PASSWORD" | Make a new app password while signed in to that same Gmail account, and save both settings again. The normal Gmail password doesn't work |
| "VISUAL_CROSSING_API_KEY is not set", or "Visual Crossing refused VISUAL_CROSSING_API_KEY" | This doesn't stop the build. Follow "Set up the weather" in step 6, and deploy again |
| "GEOAPIFY_API_KEY is not set", or "Geoapify refused GEOAPIFY_API_KEY" | This doesn't stop the build. Add or correct the key, as in step 6, and deploy again |
| "No storage is connected, so receipt photos are off" | This doesn't stop the build. Connect the storage, as in step 7, and deploy again |
| "NEXT_PUBLIC_POSTHOG_KEY holds a private PostHog key" | Delete that key in PostHog, because it was pasted in the wrong place. Save the project key, which starts with `phc_`, instead |
| "PostHog is off", or "Google Analytics is off" | This doesn't stop the build. Check the values in "Set up analytics" |
| "DATABASE_URL is not set" | Connect the database, as in step 3 |

## 9. Check that it works

1. On your phone, open the address and tap **Create an account**. Enter your email address, then the code you are sent.
   If it isn't in your inbox, look in junk or spam.
2. Create a trip, then tap **Families** and **Add a family**.
3. Tap **Your stay**, type a few letters under **Address**, tap the right address and save. The
   **Weather** and **Nearby** rows fill in after a few seconds, and **Checklist** may then suggest things to pack.
4. In **Expenses**, add an expense with **Attach receipt**, then tap the small receipt icon in the list to open the photo.
5. Tap **Invite people**, then **Send** and send the link to a second phone.
6. On the second phone, open the link, create an account, tap the other family, then **Join trip**.
7. Open the app in another browser without using the link, tap **Log in**, and check that the trip is listed.
8. On the log-in screen, try **Forgot password?**.
9. On the main screen, tap **Add to Home Screen**. Android opens its own install window. An iPhone shows the steps to follow
   in Safari.

If a link opens inside another app, such as WhatsApp or Facebook, that app stays logged in rather than your normal
browser. Log in once in your browser too, and the same trips appear.

On an iPhone, the app on the home screen may ask you to log in once more, and invite links still open in the browser. The
trip appears in both.

## 10. Later updates

Merging a pull request puts the new version online by itself, including any database changes.

Vercel may also build a preview of a pull request before it is merged. The preview's pages open but can't load or save
anything, because the database is connected to **Production** only. That protects your real trips.

## Help people find the website

New sites aren't in search results straight away, and nobody can promise a position. These steps tell the search engines that
the site exists. All are free.

**Google**

1. Go to <https://search.google.com/search-console> and sign in.
2. Under **URL prefix**, type the address of your live site, starting with `https://`, and click **Continue**.
3. Choose **HTML tag**. Copy only the letters and numbers inside `content="…"`.
4. In Vercel, open **Settings**, then **Environment Variables**. Add `GOOGLE_SITE_VERIFICATION`, paste what you copied, choose
   **Production** and save. Then deploy again (step 8).
5. Back in Search Console, click **Verify**.
6. Open **Sitemaps**, type `sitemap.xml` and click **Submit**.

**Bing**, which other search engines also use: go to <https://www.bing.com/webmasters>, sign in and choose to import from
Google Search Console.

**Your own address.** A name such as `hollyassist.com` is easier to remember and to find, but you have to buy it, usually
each year. Once you have one, open the project in Vercel, then **Settings**, then **Domains**, and add it. The site uses it
by itself after the next deploy.

## Before you charge for anything

The free plans are for personal use. Before selling a Pro plan, move to a paid plan at Vercel, whose free
plan doesn't allow commercial use, make sure the weather key above is set, and check the terms of Neon and Geoapify.

## Quiet periods between trips

Neon puts a free database to sleep after about 5 minutes without use and wakes it on the next visit, so the first screen
may take a moment longer. The data stays. Free plans have monthly limits, so check Neon's current terms if you leave the
app unused for many months.
