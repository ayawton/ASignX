# Release course authoring, achievements and gameplay updates

Latest production audit: [Database cleanup audit](Database-Cleanup-Audit.md).
The Supabase project is confirmed. `user_achievements` is a compatibility view
used by the old live API; preserve it until updated production services are
verified. The audit supersedes the unresolved-project item below and records
current hosting source metadata rather than assuming manual-only deployment.

Promotes the updated course editor and text importer, safe Markdown rendering,
achievement designer/profile experience, skeleton loading, gameplay improvements,
JSONB course-cover configuration and admin course/achievement deletion to main.
Deletion removes dependent records; shared sign-library content is preserved.

## Validation — 1 December 2026

- Client test command passed; client production build passed.
- Client lint passed with six warnings (generated WASM unused variables, component
  export boundaries and the achievement loader effect).
- Server build and all 53 tests passed, including guest isolation, XP/replays,
  awards, JSON/date codecs and deletion cascades.
- Recognition: 10 passed; NLP: 13 passed; deployment readiness tests: 2 passed.
- Configured database readiness passed: no missing/unprotected application tables,
  no retired tables and no missing achievement columns. This does not confirm
  that the configured database is the Supabase project the user is viewing.
- Git merge simulation between refreshed origin/main and origin/develop returned
  a clean merge tree. It is not a tested deployment or an actual merge.

## Release gates

1. Reconcile main's generated artifacts: the simulated merge restores 512 files
   under `client/nlp-wasm/target/debug`. Remove that directory from tracking on
   the integration/release branch; the new ignore rule alone does not untrack it.
   Compare the resulting application sources with the tested develop revision.
2. Confirm the intended production Supabase project and run the read-only
   `docs/sql/production-release-preflight.sql`. The user reports a legacy
   `user_achievements` table, but the configured database reports none.
3. Inspect the real migration journal and backup/recovery point before applying
   the 12 added migration scripts. Never infer migration history from the presence
   of one table or run an already-applied rename again.
4. If only `user_achievements` exists, the normal rename preserves awards. If both
   names exist, stop and reconcile schemas, awards and dependencies before any
   removal; no blind DROP or CASCADE. No repair migration has been prepared without
   evidence of that database's actual state.
5. Use a maintenance window for schema/API cutover: the achievement table rename
   is incompatible with old code that still queries the old name. Apply reviewed
   pending migrations and deploy matching API/client before reopening traffic.
   Keep course-cover compatibility columns/trigger during this release.
6. Follow `Deployment.md` for private recognition models, verified TLS and isolated
   upload bundles. Confirm current hosting/autodeploy settings; prior deployment
   records describe manual uploads, so a main merge alone is not a rollout.
7. Verify production login, isolated guest access, saved course covers, course
   import, camera questions, first/replay XP, existing/new awards and admin deletion
   using designated test content. Confirm recovery steps before deleting test data.

## Recovery and deferred work

Keep a verified database backup and matching previous service bundles. A service
rollback alone is insufficient after a table rename; coordinate database/API
compatibility rather than deleting migration-journal rows or replaying history.
The course-cover column cleanup is a later forward migration after all old writers
are retired. Universal success toasts remain queued and are not part of this release.

No branch merge, commit, push, production migration or hosting deployment was
performed during this preparation. Linux container validation and live browser
smoke tests remain outstanding; Windows tests do not establish Linux parity.
