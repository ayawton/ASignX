# Database backup and cleanup readiness — 1 December 2026

## Backup created

Confirmed project: `epyxoceebssmzbxtsvoo`.

Private local directory (ignored by Git):

`work/db-cleanup/backup-2026-11-30T16-32-19-892Z/`

The directory timestamp is UTC; this backup was created on 1 December in Manila.

- `database.dump`: full logical database archive; pg_restore can read its contents.
- `application.dump`: public, asignx_private and drizzle schemas and their data.
- `manifest.json`: SHA-256 hashes, snapshot row counts and restore verification.
- `application-toc.txt`: application archive inventory.
- `restore-auth-ids.json` and `expected-covers.json`: private local verification
  fixtures. Do not commit these or publish the backup directory.

Both dumps used the same exported repeatable-read snapshot through the session
pooler, with certificate verification enabled. Production access was read-only.
PostgreSQL 17.12 portable tools were downloaded from the official EDB binary
archive and checked against its published SHA-256. No database service was installed.
The tools/source checksum is recorded under `work/db-cleanup/tools/source.json`.

## Restore verification

The application archive restored into disposable local PostgreSQL successfully.
All 19 public table counts matched the exported snapshot. The full earned-award
fingerprint matched (11 awards) and all four canonical course graphics matched.
Temporary PostgreSQL instances were stopped after each test.

The application restore used minimal local Auth identity stubs to satisfy foreign
keys; it did not restore-test the complete managed Auth service. The full logical
archive was checked for readability, not full-project restoration. Database dumps
do not include Storage file bytes, deployment variables, hosting configuration or
global database-role recovery. See the [Supabase backup scope](https://supabase.com/docs/guides/platform/backups).
This is a verified application-data recovery source for the proposed cleanup,
not proof of complete platform disaster recovery. Keep a protected copy outside
this workstation before relying on it for broader recovery.

## Dependency audit

| Area | Finding |
|---|---|
| Current achievement runtime queries | Use profile_achievements; no user_achievements query remains |
| Course runtime SELECT/INSERT/UPDATE | Read/write cover_config; cover_* response aliases and request fields remain intentional |
| Client course graphic fields | Consume API fields; do not directly query removed database columns |
| Stored database functions | Only sync_course_cover_config references the legacy cover names |
| Column dependencies | Expected defaults and courses_sync_cover_config trigger only |
| Other database views referencing old cover names | None found |
| Achievement compatibility view | No separate data; no external database dependencies found |
| Drizzle schema declarations | Still declare legacy cover columns; update in the same change as the future cleanup migration |
| Historical migrations/tests | Retain old names to preserve upgrade history; do not edit applied migrations |

An actual cleanup rehearsal on the restored database exposed a hidden guest-store
dependency: its older schema has NOT NULL cover columns, and copying a JSONB-only
source catalog failed with 23502 on cover_text. The source fix in
`server/src/db/guestDatabase.ts` explicitly derives those snapshot fields from
cover_config, maintaining compatibility with both older and future guest schemas.
It does not read the old production columns. The rehearsal passed after this fix.
`server/tests/guest-cover-compatibility.test.mjs` reproduces that scenario in
disposable PGlite. All 54 server tests pass, including the new regression test.

## Cleanup prerequisites and recovery

The forward retirement migration is now prepared at
`server/drizzle/20261130164423_retire_legacy_compatibility/migration.sql`, with
matching schema-source/dictionary updates and tests. It refuses to remove an
old-name table or mismatched cover mirrors. All 55 server tests pass. This is
local development only; no production compatibility objects have been removed.

The guest fix is currently a local source change, not part of deployed production
revision 81fa0600. Commit, merge and deploy it before dropping the old columns.
Recheck the deployed revision and guest startup after rollout. Keep compatibility
objects for any old service versions still serving traffic or needed for rollback.

Prepare the forward cleanup migration, schema-source/dictionary updates and
regression tests together. Removal should explicitly target the compatibility
view, cover sync trigger/function and eight old cover columns without CASCADE.
No cleanup migration was applied during this backup/audit work.

For recovery, verify manifest hashes and restore into an isolated database first.
Use the archive's table inventory and preserved cover/award data to prepare a
reviewed repair for the affected production objects. Do not blindly restore the
full archive over a running Supabase project: newer learner activity and managed
schemas need reconciliation. The local disposable-restore commands are recorded
in the private `work/db-cleanup/verify-backup.mjs` script; those Auth stubs are for
testing only and must never replace production Auth data.

The private backup scripts are `work/db-cleanup/create-backup.mjs` and
`work/db-cleanup/verify-backup.mjs`. They read credentials from the existing local
configuration without putting passwords into command-line arguments or output.


## Retired cover columns and missing cleanup history — 1 December 2026

If migration 20261130164423_retire_legacy_compatibility fails with missing
cover_text after the cover mirrors have already been retired, rerun npm run
db:migrate from server using the updated migration command. Its narrowly scoped
repair checks all eight mirrors are absent, canonical JSONB covers are present,
legacy view/trigger/function are absent, the awards table remains, and the current
journal has no conflicting record. Only then does it record that exact historical
cleanup or restore its missing name. Course and learner tables are not rewritten.

Fresh databases and schemas with all eight mirrors continue through normal
migration. Partial retirement, invalid canonical covers, incomplete cleanup or
ambiguous history stops for review. Do not recreate retired columns or remove
journal records to force a migration. Historical migration SQL remains unchanged.
