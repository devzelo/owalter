# The client preview: the whole platform online

Everything working, for the client's feedback: the website, the patient and
therapist portals, the admin portal, real sign-up and sign-in, and emails.

| Piece | Where | Address |
|---|---|---|
| Website and portals | Vercel (project `owalter-web`) | `https://owalter-web.vercel.app` |
| Admin portal | Vercel (project `owalter-admin`) | `https://owalter-admin.vercel.app` |
| API | Render (free web service) | `https://owalter-api.onrender.com` |
| Database | MongoDB Atlas, database `owalter_preview` | — |
| Email | None for now: codes and notices only appear in Render's log | — |

The addresses assume the project names above are free. If Vercel or Render
gives you a different address, use yours everywhere below.

**How sign-in works on free addresses:** the browser never calls Render
directly. The website and the admin portal each pass `/backend/...` on to
the API (`NEXT_PUBLIC_API_URL=/backend`), so the sign-in cookie belongs to
their own address.

**No email in the preview:** the client uses ready-made accounts (step 3),
and their admin account is made for them. Signing up as someone new still
works, but its 6-digit code only shows in Render's **Logs**. Email comes with
production; to add it to the preview later, see "Adding email" at the end.

**Rules for the preview:**
- **Synthetic data only.** It isn't covered by the BAA: Render's and
  Vercel's free plans aren't, and the activation gate is on only
  because there's no real data. Tell the client not to enter real patient
  information. Real launch is plan §8, on the client's own accounts.
- Vercel's free (Hobby) plan is for non-commercial use, so this is at your
  own risk. The Pro trial (14 days) or the client's own Vercel account avoids
  that.
- **Render's free plan sleeps after 15 quiet minutes, and the first visit
  after that takes about a minute.** Step 8 keeps it awake.

---

## 1. MongoDB Atlas: a database for the preview

1. **Database Access → Add New Database User.** Use a password login, user
   `owalter_preview`, and a long generated password. Role: **Read and write
   to any database**, or better, restricted to `owalter_preview`.
2. **Network Access → Add IP Address.** Render's free plan has no fixed
   address, so add `0.0.0.0/0` for the preview. The long password is the
   lock. (Never do this for production: runbook `database.md` §3.)
3. **Connect → Drivers:** copy the connection string. Put the user and
   password in, and add the database name before the `?`:

   `mongodb+srv://owalter_preview:<password>@<cluster>.mongodb.net/owalter_preview?retryWrites=true&w=majority`

   That's `MONGODB_URI`.

## 2. Make the secrets

In a terminal, run this four times and keep each result:

```
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

| Name | Value |
|---|---|
| `MFA_ENCRYPTION_KEY` | result 1 |
| `HMAC_KEY` | result 2 |
| `DATA_ENCRYPTION_KEY` | result 3 |
| `REVALIDATE_SECRET` | result 4 |
| `SEED_PASSWORD` | a password of 12+ characters for the demo accounts |

Keep them in a password manager. Never put them in the repository or in chat.

## 3. Fill the database (from your computer)

Create `apps/backend/api/.env.preview`. It's git-ignored, like every `.env*`
file.

```
NODE_ENV=development
MONGODB_URI=<from step 1>
MFA_ENCRYPTION_KEY=<result 1>
HMAC_KEY=<result 2>
DATA_ENCRYPTION_KEY=<result 3>
SEED_PASSWORD=<your demo password>
```

Then, from `apps/backend/api`:

```
npx tsx --env-file=.env.preview src/scripts/migrate.ts
npx tsx --env-file=.env.preview src/scripts/seed.ts
npx tsx --env-file=.env.preview src/scripts/create-admin.ts --name "Your Name" --email you@example.com
```

- **migrate** builds every index. The API won't start without them.
- **seed** adds the website's content (articles, podcast, videos, reviews,
  FAQs) and the demo accounts, all with your `SEED_PASSWORD`:
  - `patient.demo@example.com`: a patient with appointments.
  - `therapist.demo@example.com` (Dr. Alex Morgan) and
    `therapist2.demo@example.com` (Dr. Sam Rivera): bookable therapists.
  - `pending.demo@example.com`: a therapist waiting for approval.
- **create-admin** prints your admin password and an authenticator secret,
  **once**. Add the secret to an authenticator app (Google Authenticator,
  1Password, Authy) straight away.

The keys must be the same ones Render gets in step 4, or the API can't read
what the seed wrote.

## 4. Render: the API

1. Push the branch to GitHub. On Render: **New → Blueprint**, and pick the
   repository. Render reads `render.yaml` at its root and asks for the
   values marked `sync: false`.
2. Fill them in:

| Name | Value |
|---|---|
| `MONGODB_URI` | from step 1 |
| `MFA_ENCRYPTION_KEY`, `HMAC_KEY`, `DATA_ENCRYPTION_KEY`, `REVALIDATE_SECRET` | from step 2 |
| `WEB_ORIGINS` | `https://owalter-web.vercel.app` |
| `ADMIN_ORIGINS` | `https://owalter-admin.vercel.app` |
| `WEB_REVALIDATE_URL` | `https://owalter-web.vercel.app/api/revalidate` |
| `PRACTICE_INBOX` | any address, for example `practice@example.com` (with no email, its notices only go to the log) |

3. Deploy. The build takes a few minutes. Then open
   `https://owalter-api.onrender.com/health`: it should say `{"status":"ok"}`.
   If it doesn't, **Logs** says why. The API names any setting that's
   missing or wrong, never its value.

## 5. Vercel: the website

**Add New → Project**, pick the repository, name it `owalter-web`.

- **Root Directory:** `apps/frontend/web`. Keep "include files outside the
  root directory" on.
- **Environment variables:**

| Name | Value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `/backend` |
| `API_ORIGIN` | `https://owalter-api.onrender.com` |
| `REVALIDATE_SECRET` | result 4 (same as Render) |
| `NEXT_PUBLIC_SITE_URL` | `https://owalter-web.vercel.app` |
| `SITE_NOINDEX` | `true` |

Deploy. In **Settings → General**, the Node.js version should be 22.x.

## 6. Vercel: the admin portal

**Add New → Project** again, same repository, name it `owalter-admin`.

- **Root Directory:** `apps/frontend/admin`
- **Environment variables:** `NEXT_PUBLIC_API_URL` = `/backend` and
  `API_ORIGIN` = `https://owalter-api.onrender.com`.

Deploy.

## 7. If an address came out different

If Vercel named a project differently (for example `owalter-web-abc.vercel.app`),
change `WEB_ORIGINS`, `ADMIN_ORIGINS` and `WEB_REVALIDATE_URL` on Render to the
real addresses (Render redeploys), and `NEXT_PUBLIC_SITE_URL` on the website
(redeploy it).

## 8. Keep the API awake

Make a free account at [UptimeRobot](https://uptimerobot.com), and add an
HTTP monitor for `https://owalter-api.onrender.com/health` every 5 minutes.
Render's free plan includes enough hours for one service running all month.

## 9. Check it yourself before sharing

1. **Website:** the home page, a blog article, the contact page.
2. **Patient:** sign in as `patient.demo@example.com` (your `SEED_PASSWORD`)
   and book a time with Dr. Alex Morgan. (A brand-new sign-up also works: its
   6-digit code is in Render's **Logs**.)
3. **Therapist:** sign in as `therapist.demo@example.com`, then accept the
   booking.
4. **Admin:** sign in at the admin address with your password and
   authenticator code. Check Users (approve `pending.demo@example.com`),
   Appointments and Website. Publish a test FAQ and see it on the home page.
5. **The client's admin account:** run step 3's `create-admin` again with
   their name and email. Send them the password and the authenticator secret
   privately (not by plain email if you can avoid it), and ask them to add the
   secret to an authenticator app and change the password from Team → Change
   your password.

## If something's wrong

| You see | Why, and the fix |
|---|---|
| The Vercel build stops with "API_ORIGIN must be the API's address" | `NEXT_PUBLIC_API_URL` is `/backend` but `API_ORIGIN` is missing on that Vercel project. Add it and redeploy |
| Render's log says the API is "refusing to start" | It names the setting (never its value). Missing indexes: run step 3's migrate again. A key "must be 32 bytes": make it again with step 2's command |
| Sign-in "can't reach Owalter" on the first try, then works | Render was asleep. Step 8 keeps it awake |
| Sign-in says "Too many attempts" for everyone at once | The API is counting everyone as one address. Check `TRUST_PROXY_HOPS` on Render: `2` is right for Vercel then Render; try `1` |
| Signed in, but the next page asks you to sign in again | The cookie didn't stick: the website or admin was opened at an address other than the one in `WEB_ORIGINS` / `ADMIN_ORIGINS`. Use the exact addresses |
| A sign-up or reset code is needed | There's no email in the preview: find it in Render's **Logs** (search for `[mail]`) |
| A blog or FAQ change in admin doesn't show on the website | `REVALIDATE_SECRET` must be the same on Render and on the website's Vercel project, and `WEB_REVALIDATE_URL` must be the website's real address. Pages also refresh by themselves within 5 minutes |

## What to send the client

> Here's a working preview of the new Owalter platform for your feedback.
>
> - Website and portals: https://owalter-web.vercel.app
> - Admin portal: https://owalter-admin.vercel.app (I'll send your sign-in
>   separately)
>
> Sign in with the test accounts below to see the patient, therapist and
> admin sides: book, message, accept, and edit the website. This preview
> sends no emails yet.
> It's a test copy: please use made-up details, never real patient
> information. The first visit after a quiet spell can take a minute to wake
> up. The legal pages, the portrait and some photos are placeholders until we
> have them from you; payments, video visits and the media library come once
> your Stripe, video and AWS accounts are set up.

## Taking it down

Delete the two Vercel projects and the Render service, drop the
`owalter_preview` database and its user in Atlas, remove the `0.0.0.0/0`
network entry, and delete the Render and Vercel projects' secrets.

## Adding email later

Make a Gmail account for the preview with 2-Step Verification on, create an
**app password** (Google Account → Security → App passwords), and on Render
set `MAIL_TRANSPORT` = `smtp`, `MAIL_FROM` = `Owalter Preview <the address>`,
`SMTP_USER` = the address, `SMTP_PASS` = the app password, and remove
`PREVIEW_NO_EMAIL`. Production uses Amazon SES instead (plan §8).
