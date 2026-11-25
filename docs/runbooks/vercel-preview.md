# Sharing the demo on Vercel (for client feedback)

This puts the **demo version** of the website online so the client can click
through it and send feedback. It's the client-approved prototype with the real
website content and sample data in the portals.

**What it is not:** the backend and database are not part of it. Nothing anyone
types is saved, nobody really signs in, and the admin portal isn't included.
The fully working version needs the deployment step (plan §8): the API on Cloud
Run, the database on Atlas, and a domain where the website, admin and API sit
side by side (sign-in cookies need them to share one domain).

## Before you start

- The code you want to show is pushed to GitHub (Vercel builds from there).
- **Don't use Vercel's free (Hobby) plan for this.** It's for personal,
  non-commercial projects only. Use the 14-day Pro trial, or have the client
  create the Vercel account. Production (plan §8.2) belongs in their account
  anyway.

## Steps

1. In Vercel, **Add New → Project**, and import the Owalter repository.
2. **Root Directory:** `apps/frontend/web`. Vercel finds the npm workspaces at
   the repository root by itself; keep "include files outside the root
   directory" on.
3. **Framework:** Next.js (detected). Leave the build and install commands as
   they are.
4. **Environment variables:** add only `SITE_NOINDEX` = `true`.
   - Leave `NEXT_PUBLIC_API_URL` **unset**: that's what makes it the demo.
   - Leave `NEXT_PUBLIC_GA_ID` unset: no analytics on a preview.
5. **Deploy.** You get an address like `owalter-web.vercel.app`.
6. In **Settings → General**, check the Node.js version is 22.x, and redeploy
   if you changed it.
7. Open the address and check:
   - the home page, a blog article and the contact page load;
   - `/robots.txt` says `Disallow: /`;
   - `/login` → "Continue with demo account" opens the patient portal.

## Message to send with the link

> Here's a preview of the new Owalter site and portals for your feedback:
> <link>
>
> - It's a demonstration: the portals show sample data, and nothing you type
>   is saved or sent anywhere. Please don't enter real patient information.
> - The website pages use your real content. The portrait, some photos and the
>   legal pages (Terms, Privacy, Notice of Privacy Practices) are placeholders
>   until we have them from you.
> - Payments, video visits and the media library come once your Stripe, video
>   and AWS accounts are set up.
> - The admin portal and real sign-in come with the next step, a full test
>   version on its own address.
>
> Comments on the look, the wording and how things flow are most useful now.

## Keeping it tidy

- Each push to the branch Vercel watches updates the preview.
- When the real site launches, delete this project or take its address down so
  two copies of the site aren't online.
