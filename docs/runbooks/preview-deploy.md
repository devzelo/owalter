# The client preview: the whole platform online

Everything working, for the client's feedback: the website, the patient and
therapist portals, the admin portal, real sign-up and sign-in, and emails.

| Piece | Where | Address |
|---|---|---|
| Website and portals | Vercel (project `owalter-web`) | `https://owalter-web.vercel.app` |
| Admin portal | Vercel (project `owalter-admin`) | `https://owalter-admin.vercel.app` |
| API | Render (free web service) | `https://owalter-api.onrender.com` |
| Database | MongoDB Atlas, database `owalter_preview` | — |
| Email | A Gmail account, with an app password | — |

The addresses assume the project names above are free. If Vercel or Render
gives you a different address, use yours everywhere below.

**How sign-in works on free addresses:** the browser never calls Render
directly. The website and the admin portal each pass `/backend/...` on to
the API (`NEXT_PUBLIC_API_URL=/backend`), so the sign-in cookie belongs to
their own address.

**Rules for the preview:**
- **Synthetic data only.** It isn't covered by the BAA: the Gmail account,
  Render and Vercel's free plans aren't, and the activation gate is on only
  because there's no real data. Tell the client not to enter real patient
  information. Real launch is plan §8, on the client's own accounts.
- Vercel's free (Hobby) plan is for non-commercial use, so this is at your
  own risk. The Pro trial (14 days) or the client's own Vercel account avoids
  that.
- **Render's free plan sleeps after 15 quiet minutes, and the first visit
  after that takes about a minute.** Step 9 keeps it awake.

---

## 1. Gmail: an account to send from

1. Make a new Gmail account for the preview, for example
   `owalter.preview@gmail.com`. Don't use a personal one.
2. Turn on **2-Step Verification**: Google Account → Security.
3. Go to Google Account → Security → **App passwords**. Create one called
   `Owalter preview` and copy the 16 letters. That's `SMTP_PASS`.

## 2. MongoDB Atlas: a database for the preview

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

## 3. Make the secrets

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

## 4. Fill the database (from your computer)

Create `apps/backend/api/.env.preview`. It's git-ignored, like every `.env*`
file.

```
NODE_ENV=development
MONGODB_URI=<from step 2>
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

The keys must be the same ones Render gets in step 5, or the API can't read
what the seed wrote.

## 5. Render: the API

1. Push the branch to GitHub. On Render: **New → Blueprint**, and pick the
   repository. Render reads `render.yaml` at its root and asks for the
   values marked `sync: false`.
2. Fill them in:

| Name | Value |
|---|---|
| `MONGODB_URI` | from step 2 |
| `MFA_ENCRYPTION_KEY`, `HMAC_KEY`, `DATA_ENCRYPTION_KEY`, `REVALIDATE_SECRET` | from step 3 |
| `WEB_ORIGINS` | `https://owalter-web.vercel.app` |
| `ADMIN_ORIGINS` | `https://owalter-admin.vercel.app` |
| `WEB_REVALIDATE_URL` | `https://owalter-web.vercel.app/api/revalidate` |
| `MAIL_FROM` | `Owalter Preview <owalter.preview@gmail.com>` |
| `SMTP_USER` | `owalter.preview@gmail.com` |
| `SMTP_PASS` | the app password from step 1 |
| `PRACTICE_INBOX` | where "a website message is waiting" notices go (the Gmail address works) |

3. Deploy. The build takes a few minutes. Then open
   `https://owalter-api.onrender.com/health`: it should say `{"status":"ok"}`.
   If it doesn't, **Logs** says why. The API names any setting that's
   missing or wrong, never its value.

## 6. Vercel: the website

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

## 7. Vercel: the admin portal

**Add New → Project** again, same repository, name it `owalter-admin`.

- **Root Directory:** `apps/frontend/admin`
- **Environment variables:** `NEXT_PUBLIC_API_URL` = `/backend` and
  `API_ORIGIN` = `https://owalter-api.onrender.com`.

Deploy.

## 8. If an address came out different

If Vercel named a project differently (for example `owalter-web-abc.vercel.app`),
change `WEB_ORIGINS`, `ADMIN_ORIGINS` and `WEB_REVALIDATE_URL` on Render to the
real addresses (Render redeploys), and `NEXT_PUBLIC_SITE_URL` on the website
(redeploy it).

## 9. Keep the API awake

Make a free account at [UptimeRobot](https://uptimerobot.com), and add an
HTTP monitor for `https://owalter-api.onrender.com/health` every 5 minutes.
Render's free plan includes enough hours for one service running all month.

## 10. Check it yourself before sharing

1. **Website:** the home page, a blog article, the contact page.
2. **Patient sign-up:** create an account with your own email. The 6-digit
   code arrives from the Gmail account. Book a time with Dr. Alex Morgan.
3. **Therapist:** sign in as `therapist.demo@example.com`, then accept the
   booking.
4. **Admin:** sign in at the admin address with your password and
   authenticator code. Check Users (approve `pending.demo@example.com`),
   Appointments and Website. Publish a test FAQ and see it on the home page.
5. **Invite the client:** admin → Team → **Invite an admin**. The client
   gets an email to set their own password and authenticator.

## If something's wrong

| You see | Why, and the fix |
|---|---|
| The Vercel build stops with "API_ORIGIN must be the API's address" | `NEXT_PUBLIC_API_URL` is `/backend` but `API_ORIGIN` is missing on that Vercel project. Add it and redeploy |
| Render's log says the API is "refusing to start" | It names the setting (never its value). Missing indexes: run step 4's migrate again. A key "must be 32 bytes": make it again with step 3's command |
| Sign-in "can't reach Owalter" on the first try, then works | Render was asleep. Step 9 keeps it awake |
| Sign-in says "Too many attempts" for everyone at once | The API is counting everyone as one address. Check `TRUST_PROXY_HOPS` on Render: `2` is right for Vercel then Render; try `1` |
| Signed in, but the next page asks you to sign in again | The cookie didn't stick: the website or admin was opened at an address other than the one in `WEB_ORIGINS` / `ADMIN_ORIGINS`. Use the exact addresses |
| No sign-up code arrives | Check the Gmail app password (`SMTP_PASS`, no spaces), and look in spam. Render's log shows `[mail] send failed` with the error type |
| A blog or FAQ change in admin doesn't show on the website | `REVALIDATE_SECRET` must be the same on Render and on the website's Vercel project, and `WEB_REVALIDATE_URL` must be the website's real address. Pages also refresh by themselves within 5 minutes |

## What to send the client

> Here's a working preview of the new Owalter platform for your feedback.
>
> - Website and portals: https://owalter-web.vercel.app
> - Admin portal: https://owalter-admin.vercel.app (you'll get an email
>   invitation to set your own sign-in)
>
> You can sign up as a patient, book, and see the therapist and admin side.
> It's a test copy: please use made-up details, never real patient
> information. The first visit after a quiet spell can take a minute to wake
> up. The legal pages, the portrait and some photos are placeholders until we
> have them from you; payments, video visits and the media library come once
> your Stripe, video and AWS accounts are set up.

## Taking it down

Delete the two Vercel projects and the Render service, drop the
`owalter_preview` database and its user in Atlas, remove the `0.0.0.0/0`
network entry, and delete the Gmail app password.
