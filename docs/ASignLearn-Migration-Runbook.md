# Sign-library extension — 3 December 2026

The next additive migration adds `sign_images`, making the active target 23 tables.
See [Sign-Library-Media.md](Sign-Library-Media.md) for upload formats and migration steps.
The 22-table count below describes the already-completed relational transition.

# ASignLearn relational transition and startup

Updated 2 December 2026. This replaces the earlier compatibility-backfill plan.

## Current scope

The user chose to keep existing learning records archived and create new course
content later. The active hierarchy starts empty. No course, unit, lesson or
question content is seeded or imported into it.

The active schema has **22 application tables**, not the previously miscounted 21.
See [Learning-ER-Schema.md](final/Learning-ER-Schema.md) for the authoritative list.
Supabase Auth/Storage and the private archive are separate from that count.

## What the migration does

Historical migrations are retained. The final forward migration is
`20261202125609_relational_learning_transition`. It:

- Moves existing learning-content, attempt, progress and practice tables into the
  private `learning_archive_20261202` schema, with their rows intact.
- Keeps accounts, signs, enrollments, heart balances and earned badges.
- Marks existing courses unpublished and preserves their original metadata in the
  archive. The existing courses remain accessible to admin management, but their
  old lesson contents are not inserted into the active hierarchy.
- Preserves active XP ledger IDs, amounts and award timestamps. Existing awards
  become historical entries with obsolete lesson/attempt references cleared; the
  full original rows remain in the archive. Leaderboards still use this one ledger.
- Creates the active direct hierarchy and the protected attempt/revision/unlock
  tables. No active `curriculum_*` tables remain.
- Removes the dedicated curriculum-image Storage policies. Existing Storage files
  are not deleted; future sign-image support is a separate task.

Storage protection correction: the transition never deletes Storage buckets or
objects through SQL, including empty buckets. Supabase protects those tables;
optional bucket cleanup would require its Storage API and is outside this migration.
If an earlier attempt failed at `storage.protect_delete()`, the failed transition
was not recorded. Rerun the corrected `db:migrate`, then both checks below. Do not
manually mark that failed migration complete.

**Stop existing API/admin/recognition writers before applying this structural
transition.** Old deployed binaries must not write while table meanings change.

## Before Supabase migration

1. Take a fresh, verified backup following
   [Database-Backup-Recovery.md](Database-Backup-Recovery.md). The workstation's older
   recovery copy is a rehearsal input, not a current production backup.
2. Check locally that `server/.env` targets the intended database without printing
   its credentials.
3. Stop the current server and any other writers to this application database.
4. Keep the backup and current application version available for recovery.

## Apply the schema

From the repository root in PowerShell:

```powershell
Set-Location server
npm run db:migrate
npm run db:check
npm run db:learning:check
```

A successful check requires all 22 active tables with RLS and no retired public
learning tables. `db:learning:check` only reads inventory; it does not add content.
Do not run the old `--stage` or `--dry-run` backfill commands: they are retired.

Schema presence selects the new backend routes automatically. The connected
frontend now uses the new flow by default; old curriculum-preview flags are not
required and should be removed from deployment configuration when convenient.
No local environment files were changed during development.

## Open the website

Use separate PowerShell terminals from the repository root:

```powershell
Set-Location server
npm run dev
```

```powershell
Set-Location client
npm run dev
```

Open the URL printed by Vite. Existing registered accounts are retained. Admins
can create a course, then its units, lessons and exercises. Save reading material,
linked sign videos and questions. Publish ancestors before publishing the exercise.
Learners enroll at course level. Empty courses display an explicit empty state.

Manual text imports now accept explicit units, lessons, multiple exercise sessions
per lesson and all five question families. True/false uses multiple-choice rows.
Older lesson-only files still create an Imported lessons unit with one exercise
per lesson. Preview writes nothing; save creates draft rows and revisions atomically.
See [Course-Text-Import.md](Course-Text-Import.md) and `docs/samples/` for syntax and
guest trials. Publish reviewed content before starting a fresh guest snapshot.
This import update needs no migration and imports no archived content automatically.

Start the existing recognition service using its documented setup before testing
camera questions. Unsupported model targets are rejected; no camera result is
fabricated. `dev:learn-preview` is the separate sample prototype, not the connected
website.

## Verified locally

Final recorded checks: **89 server tests passed**, the full client suite passed,
and the frontend production build passed. The browser used the real corrected
router factories and a disposable PostgreSQL-compatible database, with fixture
identities rather than hosted Auth. Nine layouts passed at 1440/768/390 pixels.

- Migration of a restored native PostgreSQL application backup: original ledger,
  runs and progress preserved in the archive; XP balances, badges and course covers
  preserved; active hierarchy empty. The disposable server was stopped afterward.
- Native SQL parameter codecs preserved; JSON writes bind text before JSONB casts.
- Streak, historical completed/perfect lessons and successful practices were
  compared before/after the native rehearsal; heart balances were unchanged.
- New integration tests cover protected revisions, persisted/repeated wrong answers,
  duplicate submissions, first-completion XP, permanent unlocks after insertion,
  practice recovery, copied content identities and isolated guest databases.
- A browser against a disposable database exercised admin course/unit/lesson/
  exercise creation and publication, learner enrollment, wrong-answer requeue,
  refresh recovery and completion, with the expected hearts and XP.

Actual hosted Auth/Storage playback and a physical camera still need verification
in the user's environment. This guide does not claim that Supabase has been migrated.

## Recovery

The archive is preservation storage, not an automatic rollback mechanism. A failed
transaction rolls back. If the migration commits but activation fails, stop writers
and assess the issue before restoring the verified backup. Do not reverse migrations
by hand or resume old writers against the new schema.

To repeat the workstation-only restored-copy rehearsal:

```powershell
Set-Location server
npm run db:learning:rehearse
```

It uses the private recovery archive and portable PostgreSQL tools under
`work/db-cleanup`, targets localhost explicitly, and never migrates Supabase.
