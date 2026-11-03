# ADR 0002: The web platform runs standalone for now

- **Status:** Accepted by DEVZELO on 2026-11-01. Supersedes the "shared database" parts of [ADR 0001](0001-backend-and-data.md).
- **Keeps from ADR 0001:** the API in `apps/api` (Hono, Zod) on Google Cloud Run in a US region; Next.js apps on Vercel that never process patient data server-side; server-side sessions; synthetic data outside production.

## Decision

Build the complete web platform on **its own backend and its own database**, independent of the OW mobile app and its old backend. Connecting the mobile app's data is a later, separate piece of work.

- The web's MongoDB database is ours. We own every collection, its indexes and its schema, including `users`.
- Nothing in this repo reads from or writes to the mobile app's database or old backend.

## Why MongoDB stays

Moving off the shared cluster reopens the database choice, but MongoDB is still the better fit:

1. The data layer, auth and tests are already built and working on it.
2. The later connection to mobile gets much easier if both sides are the same engine with similar documents. So we keep the mobile field names where nothing is lost (`users.userType: "patient" | "doctor"`, `phoneNumber`, `status`).

## Consequences

**For the contract.** The Development Agreement still says the web integrates with the mobile app on one shared backend and data source (§4.1–4.3), and the final $500 depends on that integration (§7.4). This ADR changes the order of work, not the contract. Nothing has been agreed with the client about a standalone phase, so the client should hear about it in writing.

**For the BAA.** Unchanged: before real patient data, MongoDB Atlas must be added to Schedule A with its own BAA (dedicated cluster, US region).

**For the later mobile connection.** Accounts created on the web and the app will need merging by email, and web appointments (`appointments`) will need mapping to mobile bookings (`bookings`). That work isn't sized or scheduled.

**For the code.**
- `users` builds its own indexes, including a unique index on email.
- Sign-up no longer has to create the Stripe customer the mobile booking flow expected. Stripe is added with the payments work.
