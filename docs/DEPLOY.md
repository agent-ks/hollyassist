# Putting Hollyassist online

Everything here uses free plans. Button names on these sites change now and then, so look for the closest match.

## 1. Move the repository to your personal GitHub account

Vercel's free (Hobby) plan does not deploy **private** repositories that belong to a GitHub **organization**, and
`agent-ks` is an organization. Moving the repository is free and keeps it private.

1. Merge the open pull request first, using **Create a merge commit** (see step 5 for why).
2. On GitHub, open the repository, then **Settings**.
3. Scroll to **Danger Zone** at the bottom and click **Transfer**.
4. Choose your personal account as the new owner, type the confirmation and finish.

Afterwards, choose the repository at its new address when you start a new Claude Code session. GitHub may ask you to
allow the Claude app on your personal account.

(The alternatives are making the repository public, or paying for Vercel Pro.)

## 2. Create the project on Vercel

1. Go to <https://vercel.com/signup>, choose the **Hobby** plan for personal use, and click **Continue with GitHub**.
   Sign in with the same GitHub account that merges your pull requests.
2. Click **Add New…**, then **Project**.
3. If the repository isn't listed, click the link to adjust GitHub permissions and allow `hollyassist`.
4. Click **Import** beside `hollyassist`. Change no settings, and click **Deploy**.
5. **This first attempt will fail** with "DATABASE_URL is not set". That is expected: the database comes next.

## 3. Add the free Neon database

1. Open the `hollyassist` project in Vercel and click **Storage**.
2. Click **Create Database**, choose **Neon**, and accept the terms if asked.
3. Choose the **Sydney, Australia** region and the **Free** plan, then create it.
4. When asked to connect it to a project, choose `hollyassist`. Tick **Production** only, and leave any
   "custom prefix" box empty.
5. In the project, open **Settings**, then **Environment Variables**, and check that `DATABASE_URL` is listed. You never
   need to copy or share its value.

Not in or near Australia? Pick the Neon region nearest you, and ask Claude to change `syd1` in `vercel.json` to match.

## 4. Deploy again

1. Open **Deployments**, click the **…** menu beside the failed one, then **Redeploy**.
2. Wait for **Ready**. The build log should say "Applied 001_trips_and_invites.sql".
3. On the project's overview page, find the address under **Domains**, such as `hollyassist.vercel.app`.

**Always open and share the app from that address.** Vercel also makes longer addresses for each deployment; those ask
visitors to sign in to Vercel, so an invite link copied from one won't work for the other families.

## 5. Later updates

Merging a pull request puts the new version online by itself, including any database changes.

When merging, choose **Create a merge commit**, not squash or rebase. On the free plan Vercel only deploys a private
repository when the latest change is under your name, and a merge commit is. For the same reason, Vercel may show a
"blocked" message on a pull request before it is merged. You can ignore that.

## 6. Check that it works

1. On your phone, open the address and create a trip. Then tap **Add a family**.
2. Under **Invite people**, tap **Send** and send the link to a second phone.
3. On the second phone, open the link, enter a name, tap the other family, then **Join trip**.
4. Refresh both phones. Both should still show the trip.
5. On each phone, open **My trips** and save **Your personal link** somewhere private.

If a link opens inside another app, such as WhatsApp or Facebook, choose "Open in browser" before joining. Otherwise that
app, not your normal browser, is what remembers you.

## Quiet periods between trips

Neon puts a free database to sleep after about 5 minutes without use and wakes it on the next visit, so the first screen
may take a moment longer. The data stays. Free plans have monthly limits, so check Neon's current terms if you leave the
app unused for many months.
