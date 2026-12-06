# Database runbook: production MongoDB Atlas

For whoever sets up and looks after the production database: DEVZELO's approved
personnel and the client's IT. Development uses a throwaway local database or
DEVZELO's free Atlas cluster, with synthetic data only. Nothing here applies to
those.

## Before real patient data

Real patient data never enters this cluster until all of these are true:

- [ ] MongoDB Atlas is added to BAA Schedule A in writing (Atlas isn't on it today; it names Firestore).
- [ ] The Atlas organization and project belong to the client (Agreement §8.1). DEVZELO personnel are invited by name.
- [ ] MongoDB's BAA is signed for that organization. It covers dedicated clusters only, so M10 or larger.
- [ ] Backups are on, and a restore test is recorded (below; BAA §13.2).
- [ ] The client authorizes patient data in writing (BAA §9.4). Only then is `PATIENT_DATA_ENABLED=true` set.

## 1. The cluster

| Setting | Value | Why |
|---|---|---|
| Tier | M10 or larger, dedicated | MongoDB's BAA doesn't cover shared or free tiers |
| Cloud and region | One US region, matching where the API runs (for example GCP `us-east1`) | All patient data stays in the US (BAA §12.1); same region keeps it fast |
| MongoDB version | 8.0, major version pinned, minor upgrades automatic | The code is tested against it; no surprise major upgrades |
| Encryption at rest | On (Atlas default) | BAA §8.1 |
| TLS | Required, TLS 1.2 or later (Atlas default) | The API refuses a connection string that disables TLS or certificate checks |
| Termination protection | On | One mistaken click can't delete the cluster |

## 2. Backups

Turn on Cloud Backup with this schedule unless the client decides otherwise
(their decision, recorded in the scope document):

| Snapshot | Kept |
|---|---|
| Daily | 7 days |
| Weekly | 4 weeks |
| Monthly | 12 months |

That meets the working recovery targets: at most 24 hours of data lost, and
back online within 48 hours (to be confirmed by the client). Continuous backup
(point-in-time restore) isn't needed for those targets and costs more.

## 3. Network

- **Preferred:** a private endpoint between the API's host and Atlas (Private
  Service Connect on Google Cloud, PrivateLink on AWS). The database is then
  not reachable from the internet at all.
- **Otherwise:** an IP access list holding only the API host's fixed outbound
  address, plus named personnel's addresses while they need access.
- **Never** `0.0.0.0/0` (the whole internet).

## 4. Database users (least privilege)

The API never connects as an admin. Each user below has only what its job
needs, so a leaked API credential can't rewrite the audit log or drop data
structures.

**`owalter_api`**, used by the running API (`MONGODB_URI`). It gets one
custom role, `owalterApi`, on the `owalter` database:

| Collections | Actions |
|---|---|
| `admin_invites`, `appointments`, `articles`, `clinical_notes`, `contact_requests`, `conversations`, `exercises`, `faqs`, `messages`, `notifications`, `one_time_codes`, `podcast_episodes`, `programs`, `progress_logs`, `rate_limits`, `site_settings`, `testimonials`, `therapist_profiles`, `users`, `video_categories`, `visit_types`, `web_sessions` | `find`, `insert`, `update`, `remove`, `listIndexes` |
| `admin_users` | `find`, `insert`, `update`, `listIndexes` |
| `audit_logs` | `find`, `insert`, `listIndexes` |
| `migrations` | none |

At startup the API checks every model's indexes (`listIndexes`), so a
collection missing from this role stops it starting. A new model needs a row
here; an API test (`test/runbook.test.ts`) fails until it has one.

`audit_logs` has no `update` or `remove`: through the API, entries can be
added and read, never changed or deleted. The TTL index still removes them
after 400 days; the database server does that, not this user. `admin_users`
has no `remove`: admins invite admins (Team), and removing one only suspends
the account. The first admin is still created by `npm run admin:create`, run
with the migration user.

**`owalter_migrate`**, used only by the release step (`MONGODB_MIGRATE_URI`):
built-in roles `readWrite` and `dbAdmin` on `owalter`. It builds and drops
indexes, changes expiry rules and rewrites old documents. Its password lives
only where the release step runs.

**People:** one Atlas account per named person, with MFA. The default is
"Project Read Only", which shows metrics and settings but not data. Data access
is granted for a specific task and then removed (BAA §8.2). No shared logins.
AI tools never see production data or credentials (BAA §3.4).

## 5. Secrets

All in the client's secret manager, never in code, chat or email. The API reads
them as environment variables:

| Variable | What |
|---|---|
| `MONGODB_URI` | `owalter_api`'s connection string, `mongodb+srv://…/owalter` |
| `MONGODB_MIGRATE_URI` | `owalter_migrate`'s, for the release step only |
| `MFA_ENCRYPTION_KEY`, `HMAC_KEY`, `DATA_ENCRYPTION_KEY` | 32 random bytes each, base64, all different: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `DELETED_ACCOUNT_APPOINTMENTS` | `anonymise` or `delete`, from the client's retention rule. Until it's set, accounts can't be deleted |

The API checks these at startup and refuses public development keys,
connections without verified TLS, and keys that repeat.

## 6. Every release

```
npm run db:migrate -w @owalter/api      # with MONGODB_MIGRATE_URI set
```

It applies pending migrations (each once, one release at a time), builds every
index and fails if any is missing. If it fails, the deploy stops and the
running API carries on. The new API then refuses to start without its indexes,
so a skipped step can't go unnoticed.

## 7. Restore test

Before patient data is authorized, then every quarter, and after any change to
backups (BAA §13.2):

1. In Atlas, restore the latest snapshot **into a new temporary cluster** in the
   same project. Never restore over the production cluster.
2. Create a temporary read-only database user on it.
3. From an approved person's machine, with only these set:
   `MONGODB_URI` (the temporary cluster), `NODE_ENV=production` and the
   production keys, run `npm run db:check -w @owalter/api`. It changes nothing
   and prints only collection names, document counts and any missing indexes.
4. Compare the counts with production's at the snapshot time (`db:check`
   against production, run with the API's user). Note any difference.
5. Delete the temporary user and cluster.
6. Fill in the record below and keep it with the client's compliance records.

| Date | Snapshot time | Restore started | Restore finished | Counts match? | Indexes present? | Done by | Notes |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

The time from "restore started" to "restore finished" is the measured recovery
time; it must fit inside the 48-hour target with room to spare.

## 8. Deleting an account

Admins delete accounts in the admin portal (Users → a suspended account →
Delete). It takes the person's email typed in full, and runs as one
transaction:

- upcoming appointments are cancelled, with a notice to the other person;
- sessions, pending codes, the therapist profile and the account are removed;
- a patient's appointment history is anonymised or removed, as
  `DELETED_ACCOUNT_APPOINTMENTS` says. A therapist's is always anonymised,
  because those rows are other patients' records.

Audit entries stay; they hold identifiers only and expire after 400 days.
Deleted data remains in backups until those snapshots expire (12 months with
the schedule above). Tell the person so if they ask.
