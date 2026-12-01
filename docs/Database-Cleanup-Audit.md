# Production database cleanup audit — 1 December 2026

## Current local cleanup follow-up

Prepared forward migration `20261201090000_retire_legacy_compatibility` with a
matching schema snapshot. It locks course writes, rejects divergent cover mirrors
or an achievement relation that is not a view, and removes the compatibility view,
eight cover mirrors and sync trigger/function without CASCADE. Existing
`profile_achievements` records and `cover_config` recipes are retained.

Guest catalog copying now derives legacy mirror values from JSONB, supporting both
old bundled guest templates and newly migrated templates. Regression coverage
checks pre/post-cleanup snapshots, preservation of an existing award and custom
cover, refusal of divergent mirrors, and an old template reading a cleaned source.
Runtime postgres.js codecs are unchanged.

Production was not changed by this follow-up: a certificate-verified connection
attempt failed with DNS `ENOTFOUND` for the configured Supabase pooler. No Railway
CLI is installed in this execution environment. Earlier deployed-state claims
below are historical evidence, not a fresh live check.

Release order: verify a current recoverable backup and deployed API revision;
deploy the guest reader fix through the normal main-first release workflow;
apply the migration using `npm run db:migrate` from `server` in a trusted release
environment; run `npm run db:check` and verify existing awards, course graphics and
two isolated guest sessions. Do not roll back to a backend that queries the old
view or columns after removal. Never apply all pending migrations without review.

## Confirmed target

The user confirmed Supabase project `epyxoceebssmzbxtsvoo`. The configured database
connection and Supabase URL both identify this project. PostgreSQL reports 17.6.
All queries in this audit were read-only; no migration or cleanup was executed.

## Achievement compatibility view

`public.profile_achievements` is the real table and has 11 award records at audit
time. `public.user_achievements` also exists, but its relation kind is `v` (view),
not `r` (table). Its definition is:

```sql
SELECT user_id, achievement_id, unlocked_at FROM profile_achievements;
```

It uses `security_invoker=true`; service_role has SELECT. The dependency query
found no external database objects depending on this view. That does not detect
application SQL dependencies: the production main revision's `personal.ts`
still selects from it. It holds no separate awards to copy or delete.

The earlier readiness result excluded ordinary retired tables but did not examine
views. Therefore "no user_achievements table" did not mean the relation was absent.
`check-db.ts` now reports compatibility views separately without treating an
intentional rolling-deployment bridge as a missing-schema failure.

## Covers and migration history

All four courses have matching `cover_config` and deprecated cover-column values.
The migration journal records the achievement rename, JSONB cover migration and
admin deletion migration, plus earlier learning-record and practice migrations.
Do not replay those migrations or delete their journal entries.

Keep the eight deprecated cover columns and sync trigger/function during the
release. Current development code uses JSONB, but the production revision predates
that change. Do not drop compatibility structures while old code is live.

## Deployed release and recovery gates

Railway API deployment `5af8d47a-f273-4d85-8614-dd074968dbf4` reports SUCCESS and
commit `7026804e8926a17539ffeb80385219d01de23e73` from main. The most recent READY
production Vercel deployment also identifies that commit. Railway recognition
remains on deployment `6ca42849-394d-46c5-9cc2-3ad56d240768`.

Hosting now reports GitHub source metadata; the historical documentation's
manual-only deployment assumption is not current proof of hosting behavior.
Both GitHub repository URLs ASignX-Frontend and ASignX resolve to repository ID
1354302978. There is no separate production repository implied by those names.

The updated source has not been merged to production main at audit time. Preserve
the user's main-first release workflow. Confirm an actual backup/recovery point
before changes: no backup was created or restore-tested by this audit. pg_dump is
not available in the checked standard locations and the local Docker daemon is
not running; these observations do not establish Supabase backup availability.

## Remaining execution order

1. Merge the reviewed source to main and verify the resulting production API and
   client revision, including host build success and required recognition endpoints.
2. Verify a database backup and its recovery procedure; retain previous service
   deployment identifiers as service rollback references, not database backups.
3. Verify learner login, existing/new awards, guest isolation, covers, lesson XP and
   replay behavior against the updated production services.
4. Prepare/test a new forward cleanup migration: assert the old achievement name
   is a view with the expected definition, then DROP VIEW without CASCADE; remove
   the cover sync trigger/function and eight deprecated columns only after all old
   writers and rollback dependencies are retired. Maintain schema sources, data
   dictionary and migration regression tests with this change.
5. Apply that tested migration to the confirmed target, verify all 11 existing
   awards (allowing legitimate concurrent additions) and course graphics remain,
   then run readiness checks and production smoke tests again.

Do not issue DROP TABLE user_achievements: it is a compatibility view, and removing
the real profile_achievements table would erase earned-award associations.
