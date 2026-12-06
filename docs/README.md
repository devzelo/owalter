# Documentation

| Folder | What's in it | In git? |
|---|---|---|
| [`architecture/`](architecture/OVERVIEW.md) | Repository layout, how the frontend, backend and database fit together, how it runs today, and the recommended production database | Yes |
| [`adr/`](adr/) | Architecture decisions: [0001](adr/0001-backend-and-data.md) backend and data, [0002](adr/0002-standalone-web-platform.md) standalone web platform | Yes |
| [`review/`](review/2026-11-03-review-and-qa.md) | Full review and QA of 2026-11-03, plus the [coverage matrix](review/COVERAGE.md) | Yes |
| [`plan/`](plan/IMPLEMENTATION_PLAN.md) | Section-by-section implementation plan from that review | Yes |
| [`feedback/`](feedback/2026-12-03-client-feedback-specs.md) | Client feedback on the test build, analysed against the code, with implementation specs by module, feature and role | Yes |
| [`migration/`](migration/URL_MAP_DRAFT.md) | Draft URL map from orlandowalters.com (Agr §5.3) | Yes |
| [`runbooks/`](runbooks/database.md) | Operating procedures: [production database](runbooks/database.md) (cluster, backups, least-privilege users, release step, restore test, deletion) | Yes |
| `contract/` | The Development Agreement and BAA (PDF; the client's signature lines are blank on these copies), and `OWALTER_PROJECT_SCOPE.md`, our working summary of them | **No**, git-ignored: commercial terms and internal notes stay local (Agr §15; BAA §16.3) |

Per-app notes live next to the code: [`apps/frontend/web/README.md`](../apps/frontend/web/README.md). Browser checks: [`e2e/README.md`](../e2e/README.md).

The PDFs are binding; everything else here is our working material. Source backups live in `../backups/` (local only, git-ignored).
