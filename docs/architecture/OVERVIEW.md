# Architecture overview

How the Owalter web platform is laid out, how it runs today, and what it should run on in production. Decisions behind it: [ADR 0001](../adr/0001-backend-and-data.md) and [ADR 0002](../adr/0002-standalone-web-platform.md). Last checked 2026-11-03.

## Repository layout

```
owalter-source/                      Turborepo, npm workspaces
├── apps/
│   ├── frontend/
│   │   ├── web/      @owalter/web    Public website + patient and therapist portals (Next.js 15)   :3000
│   │   └── admin/    @owalter/admin  Admin portal (Next.js 15, noindex)                            :3001
│   └── backend/
│       └── api/      @owalter/api    REST API (Hono on Node, Zod-validated), for Google Cloud Run  :4000
├── packages/
│   ├── frontend/
│   │   ├── ui/           @owalter/ui          Design tokens, components, charts, logo
│   │   └── api-client/   @owalter/api-client  Typed browser client for the API
│   ├── backend/
│   │   └── db/           @owalter/db          Mongoose models (server-only)
│   └── shared/
│       ├── contracts/          @owalter/contracts          Zod request/response schemas used by both sides
│       └── typescript-config/  @owalter/typescript-config  Shared tsconfig presets
├── e2e/        Browser checks against a running stack (own install)
└── docs/       adr/ · architecture/ · review/ · plan/ · migration/ · contract/ (local only, git-ignored)
```

**The boundary is enforced by dependencies, not just folders.** Frontend apps depend on `ui`, `api-client` and `contracts`. The API depends on `db` and `contracts`. No frontend package imports `db`, and the API never imports `ui`. Imports use package names, so moving a folder never breaks code. The only shared code is `contracts`, which means a form and the server validate input with the same schema.

## Request path

```
Browser ──HTTPS──► Next.js on Vercel          (page code only; never sees patient data, BAA Schedule A)
   │
   └──HTTPS, cookie──► API on Cloud Run (US)  (auth, roles, ownership, validation, audit)
                          ├──► MongoDB         (system of record)
                          └──► Amazon SES      (notice-only email)
```

Portal pages fetch patient data in the browser, straight from the API. Next.js server components never render patient data.

## How it runs today

| | Development (now) | Production |
|---|---|---|
| Frontend | `next dev --turbopack` on :3000 and :3001 | Not deployed. Plan: Vercel Pro in the client's account |
| API | `tsx watch` on :4000 | Not deployed. No Dockerfile or Cloud Run config yet |
| Database | A real `mongod` 7.0.24 started by `mongodb-memory-server` in `apps/backend/api/.data/dev`. **It's wiped and reseeded with synthetic accounts on every start**, so nothing persists | **None exists.** `MONGODB_URI` is required when `NODE_ENV=production` |
| Email | Printed to the API console | Amazon SES, required in production (untested) |
| Backups | n/a | None configured |

The production guards (real database, real encryption key, SES) only apply when `NODE_ENV=production`, and nothing sets that yet. That's a release blocker: see plan §2.

`NEXT_PUBLIC_API_URL` decides the frontend mode: set, it's the live product; unset, it's the client-approved demo with sample data.

## Which database: MongoDB Atlas (recommended)

**Use MongoDB Atlas, an M10 dedicated cluster on Google Cloud in a US region (`us-central1`, next to Cloud Run), in an Atlas organisation opened by Therapeutic Presence Inc., with Cloud Backup on.** Keep Mongoose.

| | MongoDB Atlas M10 | Firestore | Cloud SQL (Postgres) |
|---|---|---|---|
| In BAA Schedule A today | No; needs an amendment | **Yes** | No; same Google BAA, but needs an amendment |
| BAA | Included in MongoDB Cloud Terms for self-service pay-as-you-go accounts ([MongoDB](https://www.mongodb.com/products/platform/trust/hipaa)) | Google Cloud BAA ([Google](https://docs.cloud.google.com/docs/security/compliance/hipaa)) | Google Cloud BAA |
| Cost at launch | About $57/month ($0.08/hr, [pricing](https://www.mongodb.com/pricing)) plus small backup costs | About $0–5/month | About $28–100/month |
| Rewrite needed | **None**: all 86 API tests stay valid | 12–18 developer-days | 10–15 developer-days |
| Later mobile connection (Agr §4.3) | Same engine as the mobile app's users and bookings | Splits the record | Third engine |
| Double-booking guard | Works as built (unique partial index) | Needs a redesign | Strongest (exclusion constraint) |

Why Atlas: it needs no rewrite inside a $3,000 fixed price, it keeps the later mobile connection a mapping job, and it fits the $200/month ceiling at realistic launch use. Firestore's advantage is smaller than it looks, because Schedule A needs amending anyway: it names Identity Platform, which we don't use, and "Cloud Run functions" rather than a Cloud Run service.

**Choose M10, not the cheaper Flex tier,** because Flex has no private networking to Cloud Run, no custom backup policy and no on-demand snapshots. MongoDB's HIPAA page doesn't name a minimum tier for the BAA, so ADR 0001's "M10 or higher" claim isn't supported. M10 is still right for these other reasons.

**What would change the recommendation:**
- The client refuses Atlas in writing. Then Firestore, with an Agreement §4.5 notice for the rewrite.
- The client drops the mobile integration and prefers lower monthly cost. Then Firestore saves about $55/month.
- The product turns heavily relational around payments and reporting, with integration dropped. Then Cloud SQL.

**Before any patient data, whichever database is chosen:**
1. The client adds the database to BAA Schedule A in writing.
2. Backups are switched on and a restore has been tested.
3. Indexes are built in a release step that fails the deploy if they fail.
4. The app uses least-privilege database users, with insert-only access to audit logs.
5. TLS is required on the connection string.

The plan's database section covers these.
