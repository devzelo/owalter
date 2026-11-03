# ADR 0001: Backend and data for the web platform

- **Status:** Accepted by DEVZELO on 2026-10-26. **Partly superseded by [ADR 0002](0002-standalone-web-platform.md) on 2026-11-01:** the web now has its own database rather than sharing the mobile app's, and owns the `users` collection. The API on Cloud Run, patient data staying off Vercel, and server-side sessions all still stand. The Schedule A change in §4 needs the client's written approval before any real patient data flows.
- **Context documents:** Development Agreement Rev4 §2.3, §4.3, §10.3, §11; BAA §8–§10, §12 and Schedule A; `OWALTER_PROJECT_SCOPE.md` §13 (conflicts C1–C3).

## 1. Problem

The web platform must share **one account and one set of data** with the existing OW mobile app (Agr §4.1, §4.3). That data lives in **MongoDB Atlas** behind a NestJS backend on Vercel, plus Firestore for chat and programs. Our working scope is the web repo only: we don't modify the mobile app or its backend.

The BAA's Schedule A describes a different stack: Firestore + Identity Platform + Cloud Run, with no patient data processed on Vercel.

The existing backend can't simply be reused from the web:
- It has no admin role, CMS, audit log, data export or MFA.
- It has critical vulnerabilities (scope doc C8).
- It runs on Vercel.
- We may not change it.

## 2. Options considered

| Option | Verdict |
|---|---|
| **A. Web calls the existing NestJS backend directly** | Rejected. Missing admin/CMS/audit features, which we can't add (not our code); patient data processed on Vercel; open security holes. |
| **B. Migrate everything to Firestore + Identity Platform (Schedule A as written)** | Rejected. Needs a full data migration and a rewrite of the mobile app and backend: "major architectural reconstruction" and "extensive data migration" (Agr §10.3), and outside our working scope. |
| **C. Our own API on the same MongoDB** | **Chosen.** |

## 3. Decision

1. **Database:** keep the shared **MongoDB Atlas** cluster as the system of record. The web reads and writes the same collections as the mobile backend (`users`, `bookings`, …), with compatible field names and types. Web-only data goes in new collections the mobile backend never touches: `web_sessions`, `audit_logs`, `rate_limits`, and later CMS content and admin users.
2. **API:** `apps/api` in this monorepo. It's **Hono on Node**, Node.js + REST as recommended in Agr §2.3, with Zod validation on every request. Request and response schemas live in `packages/contracts` and are shared with the web and admin apps.
3. **Hosting:** the API runs on **Google Cloud Run** in a US region. Google's BAA covers Cloud Run, but Schedule A's row names "Cloud Run functions", so the row needs updating to the Cloud Run service (corrected 2026-11-03). The Next.js apps stay on Vercel and **never handle patient data on the server**. Portal pages fetch patient data in the browser, straight from the API on Cloud Run, as Schedule A describes.
4. **Auth:** same credentials as the mobile app (bcrypt hashes in `users`), but web sessions are **server-side**:
   - an httpOnly, SameSite=Lax cookie; only a SHA-256 hash of the token is stored;
   - 30-minute idle timeout and 12-hour absolute lifetime;
   - instant revocation, with the role re-checked on every request.
   Admins get a separate account collection with MFA required (Agr §11.1).
5. **Chat and programs data in Firestore:** the API reads and writes it with the Firebase Admin SDK, so the browser never talks to Firestore directly. The mobile app's direct Firestore access stays as it is (not our code).
6. **Local development:** with no `MONGODB_URI`, the API starts an in-memory MongoDB seeded with synthetic accounts. Real patient data never reaches a non-production environment (BAA §9.1).

## 4. Consequences

**Required from the client, before production patient data:**
- **Add MongoDB Atlas to BAA Schedule A** (BAA §10.5, §18.2), with:
  - an Atlas BAA (included in MongoDB's Cloud Terms for self-service pay-as-you-go accounts; MongoDB's HIPAA page names no minimum tier). Use a dedicated M10 cluster anyway, for private networking to Cloud Run and configurable backups (see `docs/architecture/OVERVIEW.md`, corrected 2026-11-03);
  - the cluster in a US region (BAA §12.1);
  - encryption at rest on, plus backups.
  The cluster tier counts toward the $200/month ceiling (Agr §10.4), so check its price against Schedule A.
- Update Schedule A's backend line to "Cloud Run (`apps/api`)" and confirm the Atlas region.
- Report scope doc C7/C8 (live backend secrets and vulnerabilities) to the client in writing. The web's API doesn't fix the mobile backend.

**Engineering consequences:**
- *(Superseded by ADR 0002: the web owns `users` now.)* The `users` model in `packages/backend/db` must stay compatible with the mobile backend's schema, and it never builds or changes indexes there (`autoIndex: false`). Verify field names against the live cluster during the technical assessment (Agr §4.4).
- Collections the mobile app also writes can change underneath us, so API code reads them defensively (lean reads, explicit `select`).
- Since the old backend may log users in with long-lived tokens, "suspend user" in the admin portal must also update `status` in `users` (the mobile backend's own check), not only revoke web sessions.
- Cloud Run deployment (container image built with `turbo prune @owalter/api --docker`) comes in Phase 3.

## 5. Security baseline in `apps/api` (BAA §8)

| Control | Where |
|---|---|
| Input validation on every route (Zod) | `packages/contracts`, `@hono/zod-validator` |
| Server-side sessions, idle and absolute timeouts, revocation | `src/auth/session.ts` |
| Deny-by-default role gates, refusals audited | `src/auth/middleware.ts` (`requireRole`) |
| Audit log (auth, denials; admin and record access next); 400-day retention; no PHI | `packages/db` `AuditLog`, `src/lib/audit.ts` |
| Login throttling across instances, no account enumeration (constant-time miss) | `src/auth/routes.ts`, `src/lib/rate-limit.ts` |
| CORS allowlist, origin check on writes (CSRF), `Cache-Control: no-store`, secure headers, body limit | `src/app.ts` |
| Logs carry method/path/status only | `src/app.ts` |
| Tests for each of the above | `test/auth.test.ts` |
