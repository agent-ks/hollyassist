# Putting Hollyassist online

Everything here uses free plans. Button names on these sites change now and then, so look for the closest match.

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
5. **This first attempt will fail** with "DATABASE_URL is not set". That is expected: the database comes next.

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

## 4. Deploy again

1. Open **Deployments**, click the **…** menu beside the failed one, then **Redeploy**.
2. Wait for **Ready**. The build log should say "Database is up to date."
3. On the project's overview page, find the address under **Domains**, such as `hollyassist-umber.vercel.app`.

**Always open and share the app from that address.** Vercel also makes longer addresses for each deployment; those ask
visitors to sign in to Vercel, so an invite link copied from one won't work for the other families.

## 5. Set the super admin passcode

The super admin page lists every trip. It stays locked until you add a passcode in Vercel.

1. Make up a passcode of **at least 12 characters** that you use nowhere else. A password manager can create one, or join
   four or five unrelated words. Save it in your password manager.
2. In Vercel, open the **hollyassist** project, then **Settings → Environment Variables**, and add a new one.
3. For the name (or key), type `SUPER_ADMIN_PASSCODE`.
4. For the value, type your passcode.
5. Choose **Production** only. If there is a **Sensitive** switch, turn it on.
6. Click **Save**.
7. A new setting works only in deployments started after you save it. Open **Deployments**, click **…** beside the
   latest one, then **Redeploy**, and wait for **Ready**.
8. Open your app's address with `/super` at the end, and enter the passcode.

You stay signed in on that device for 12 hours. After 10 wrong tries, wait 15 minutes. To change the passcode, edit the
same setting and redeploy, which also signs out every device. Never write the passcode in GitHub, because the repository
is public.

## 6. Later updates

Merging a pull request puts the new version online by itself, including any database changes.

Vercel may also build a preview of a pull request before it is merged. The preview's pages open but can't load or save
anything, because the database is connected to **Production** only. That protects your real trips.

## 7. Check that it works

1. On your phone, open the address and create a trip. Then tap **Add a family**.
2. Under **Invite people**, tap **Send** and send the link to a second phone.
3. On the second phone, open the link, enter a name, tap the other family, then **Join trip**.
4. Refresh both phones. Both should still show the trip.
5. On each phone, open **My trips** and tap **Create an account**. Use a mobile number or email, and a password.
6. Open the app in another browser, tap **Log in**, and check that the same trip appears.
7. Save **Your personal link** somewhere private. It is the way back in if you forget your password.

If a link opens inside another app, such as WhatsApp or Facebook, choose "Open in browser" before joining. Otherwise that
app, not your normal browser, is what remembers you.

## Quiet periods between trips

Neon puts a free database to sleep after about 5 minutes without use and wakes it on the next visit, so the first screen
may take a moment longer. The data stays. Free plans have monthly limits, so check Neon's current terms if you leave the
app unused for many months.
