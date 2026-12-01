# Release preparation — 30 November 2026

## Current development follow-up — 1 December 2026

The original production merge is deployed. Local follow-up changes now include:

- JSONB-aware guest snapshots and a guarded forward migration:
  `20261130164423_retire_legacy_compatibility`.
- Updated Drizzle schema, course dictionary and ER diagram sources.
- Shared success-toast host replacing temporary success banners in admin course,
  achievement and sign actions, imports, enrollment and profile updates.

The toast is implemented locally; the older queued description below is historical.
Its design rule remains Pending consistency review. It preserves errors,
persistent account instructions, gameplay feedback, Saved indicators and achievement
reveals. Checks cover a five-second timer, hover/focus pause, deduplication,
navigation persistence and a maximum stack of three. Actual component screenshots
were checked at 1280px, 768px, 390px and 320px without clipping; Zen was not used.

Server validation: all 55 tests passed, including guarded retirement/data
preservation, import graphics and JSONB-only catalog/older guest-template coverage.
The full client suite (including toast behavior), lint and production build
passed; lint retains the six previously documented warnings. The exact forward
migration also passed a rehearsal on the restored backup in local PostgreSQL,
followed by successful isolated guest-store creation. Production was untouched.

Production rollout order for this follow-up:

1. Commit/review/merge the source, schema, migration, documentation and tests.
2. Deploy the API build (its guest template replays the new migration locally)
   and client. This build also tolerates the old production cover schema.
3. Verify deployed revision/readiness and create a fresh verified backup if any
   learner data has changed since the recorded backup.
4. Apply the forward cleanup through the normal migration runner; verify awards,
   graphics and isolated guest enrollment again. It does not use CASCADE.

No commit, push, deploy or production migration was performed for these follow-up
changes. The earlier backup and live-release evidence is in
`Database-Backup-Recovery.md` and `Deployment-Verification.md`.

Latest finding — 1 December 2026: the user confirmed the project. The old
achievement name is a compatibility **view**, not a table; the live API still
queries it. See [Database cleanup audit](Database-Cleanup-Audit.md) for verified
relation types, deployed revisions and remaining execution gates. This supersedes
the earlier unresolved-project and absent-relation inference below.

Updated 1 December 2026: see [the production PR draft](Production-PR.md) for
completed checks, integration cleanup and remaining release gates. The refreshed
remote refs match the revisions below; main has 10 unique commits and develop
has 57. Their simulated merge is conflict-free but restores 512 generated Rust
files that must be untracked on the integration branch. `.gitignore` now excludes
the Rust target directory to prevent future additions.

The configured database's read-only readiness check passed with no retired tables,
including no `user_achievements`. This conflicts with the user's Supabase view;
confirm project identity before migration or deletion. The earlier DNS failure was
an execution-environment restriction; a network-enabled retry connected successfully.
No production migration was run. Use the supplied metadata-only
[Supabase preflight](sql/production-release-preflight.sql) in the intended project.

## Queued after this release

Universal success toast: user requested development be queued while production
preparation takes priority. Sample: `outputs/success-toast-sample.html`.
Use a shared root host, polite announcements, dismiss control, five-second timeout
paused on hover/focus, duplicate suppression and navigation persistence. Replace
temporary success banners; preserve validation, errors, persistent notices,
Saved/Unsaved indicators and achievement celebrations. Proposed desktop placement
is bottom-right; mobile placement clears bottom navigation and safe areas.
Record the shared design rule as Pending consistency review when implemented.
The sample is not an implemented application feature.

## Branch and database review

Local inspection found `develop` at `d661042f` and `main` at `7026804e`.
These are local refs, not a fresh verification of remote or deployed state.
The production deployment guide also describes CLI-uploaded backend bundles;
merging branches alone does not establish that all services are deployed.

The course-cover migration backfills `courses.cover_config`, retains eight
deprecated cover columns and installs `courses_sync_cover_config` plus
`sync_course_cover_config()` for rolling compatibility. Keep that bridge during
the first production rollout. It is intentional duplication, not an unrun DROP.

The simplify-practice migration already renames heart-practice tables and removes
`practice_attempts`, `recognition_sessions`, `recognition_results` and
`model_versions`. It stops if legacy practice/recognition history exists; review
retention or archival explicitly rather than bypassing that guard. Model-version
labels are copied to exercise attempts before removing the lookup.

## Release order

1. Refresh remote refs and review the complete develop-to-main change set.
2. Run the checks in `Deployment.md`; resolve failures before promotion.
3. Verify production migration history, existing schema and backups using the
   explicitly identified production target. No production state was inspected in
   this documentation review.
4. Apply reviewed upgrade migrations with the cover compatibility bridge intact;
   deploy the matching services and client, then verify existing cover values,
   lesson attempts/replay XP, awards, guest isolation and admin deletion.
5. Promote the reviewed release through the repository's normal main-branch PR
   workflow and confirmed hosting workflow; coordinate deployment order with the
   migration step above.
6. After the JSONB release is verified and old writers/rollback dependencies are
   retired, prepare a new forward cleanup migration. Verify cover equivalence,
   remove the bridge trigger/function and eight deprecated cover columns without
   CASCADE, and update schema sources, dictionary, diagrams and regression tests.

Do not rewrite historical migrations or remove tables merely because their names
look old. Lesson runs and lesson progress have separate attempt/summary roles;
they are not cleanup targets in this release review.
