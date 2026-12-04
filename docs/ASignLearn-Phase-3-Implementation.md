# Relational correction — authoritative current status, 2 December 2026

Admin access correction: the content editor consumes the workspace's profile-
verified `isAdmin` and matching user ID through Outlet context. It no longer treats
the Supabase session role (normally `authenticated`) as the application's admin
role. This corrects an editor-only denial while the admin sidebar remained visible.
Backend authentication and administrator guards are unchanged. The regression test
covers authenticated-session admins, non-admins, stale account IDs and forged session
role values. This correction changes no database records or schema.

The user's final decision supersedes the compatibility/staging implementation
described below. Active content is courses → units → lessons → exercises →
exercise_questions → question_options. The active schema has 22 application tables;
the earlier 21-table count was an arithmetic error. Existing learning content and
attempt/progress records are archived in `learning_archive_20261202`, not converted
or imported into active lessons. Historical XP IDs/amounts/times, accounts, sign
videos, hearts and earned badges are preserved.

`learningRuntime`, `learningRoutes`, `learningAdmin`, `learningViews` and
`learningRecognition` implement the corrected flow. The schema-presence switch
selects it after migration; old SQL routes are retained only for pre-transition
databases and historical migration tests, never as parallel writers on the new
schema. Frontend course/lesson/admin screens now use the new flow by default.
Dedicated curriculum-image UI is disconnected; images belong to the later sign
library development. Existing videos and lesson sign links remain supported.

Authoritative schema: [final/Learning-ER-Schema.md](final/Learning-ER-Schema.md).
Migration/startup: [ASignLearn-Migration-Runbook.md](ASignLearn-Migration-Runbook.md).
Do not use the old backfill/staging commands described in the historical notes.

Final verification for this correction: 89 server tests, the full client suite,
production frontend build, Drizzle snapshot consistency, native PostgreSQL restored-
backup archive rehearsal and the real-router local browser workflow passed. The
browser flow created/published content through the admin UI, enrolled a learner,
requeued a wrong answer, refreshed and completed the exercise with the expected
two hearts and 10 XP. Nine responsive layouts passed without JavaScript errors.
The latest mobile admin/course screenshots were reviewed. Hosted Auth/Storage and
physical camera capture remain environment checks after migration, not verified
by this local browser run. No Supabase migration, new curriculum seeding or local
environment-file changes were performed.

# Phase 3 implementation status

## Admin editor connection

The gated admin course hierarchy reader now returns mapped units, lessons,
sessions and their latest private revision from one consistent transaction. Session
metadata saves check the expected revision and advance it, protecting against stale
edits. HTTP regression checks cover the real hierarchy response, a successful save
and a stale subsequent save.

`VITE_CURRICULUM_AUTHORING_PREVIEW=1` exposes the workspace route
`/dashboard/admin/courses/:id/curriculum`. Administrators can select real sessions,
edit prompts, choice keys/text, target signs/words and XP, save draft revisions,
and explicitly save/publish replacements for already published sessions. Stable IDs
are retained. The page uses the shared form skeleton, existing admin controls and
success toast, blocks discarding dirty edits through its own navigation, and guards
duplicate saves. Server role checks remain authoritative.

This is an initial connected editor, not the complete hierarchical builder: adding
units/sessions/questions, media/pair/sequence authoring, first publication controls,
reorder controls and browser/design review remain outstanding. No preview/authoring
flags were enabled for the live app. All 80 server tests and the preview-flag build
pass; actual browser/real-camera validation remains separate.

## Explicit lesson/unit ownership

The additive mapping migration introduces private `curriculum_lessons`, with one
unit per lesson and a unique positive lesson position within that unit. Migration
refuses existing multi-unit ambiguity. Session writes populate/verify their lesson
mapping; triggers reject cross-course mappings and moving used lesson parents.
Ordinary ordering retains stable lesson/session IDs and their unlock history.

Backfill now maps every legacy lesson, including material-only lessons, to its
course's compatibility unit. Material-only history remains on the explicit material
completion path. Guest snapshots and older templates receive the new mapping;
older source deployments without it remain compatible while rollout is disabled.
Coverage reads the mapping rather than inferring lesson membership from exercises,
and progression uses mapped unit/lesson positions with earlier unfinished material
as a blocker. The admin builder/API wiring and browser checks remain pending.

## Publication and lesson completion integration

The admin-guarded revision endpoint now validates a session's ancestors, expected
revision, approved published-sign video references, recognition targets and the
combined lesson XP budget. Published keys are revised through a new immutable
snapshot rather than overwritten. It is gated by `ASIGNX_CURRICULUM_AUTHORING=1`,
which remains unset. Relational editable question authoring and the approved admin
builder UI still need integration; this endpoint is the publication seam.

Required exercise completion now records one compatible lesson completion fact,
preserving historical completion timestamps and award rows. Each required session
must have a completed run; perfect-lesson facts require a perfect completed run for
every required session. The bridge finalizes its lesson run through the existing
completion UPDATE so achievement triggers observe it; it grants no bonus XP.
New required content changes current coverage without deleting historical facts.

When the curriculum write rollout flag is enabled, legacy lesson grading and legacy
camera routes reject submissions, preventing simultaneous old/new reward writers.
The existing player remains active with flags off. Regression coverage checks the
publication failures, immutable prior keys, lesson-scope metrics, duplicate completion
and preservation after new required work. Browser and real-camera rollout validation
and the remaining lesson/material mapping and authoring work are still outstanding.

## Migration package and remaining activation gates (2 December 2026)

The connected preview now wires matching, sequencing and camera/fingerspelling
controls as well as choices. Matching uses shared selects and sign media; sequence
tiles have keyboard-operable movement buttons; camera uses the shared frame-stream
transport and explicit Capture then Check. Learner projections retain only display
item metadata, not pair/order keys. Start-time revision validation rejects malformed
keys, missing media for matching/sequencing and unsupported fingerspelling targets.
This is not yet admin publication validation or real-camera end-to-end evidence.

The transition CLI provides read-only check, automatically rolled-back dry-run and
explicit unpublished staging modes. The backfill regression verifies rollback leaves
no staged runs, repeated unchanged staging is idempotent and drift refuses overwrite.
Drizzle reports no outstanding schema/source drift.

See [ASignLearn-Migration-Runbook.md](ASignLearn-Migration-Runbook.md) for the additive
schema procedure and separate restored-copy backfill rehearsal. Additive migrations
are locally tested independently of activation. Existing learner routes stay active;
no flags, database migration or stage command were run on the live database.

Full activation remains incomplete: explicit lesson/unit/material mapping, relational
question authoring, publication/media validation, completion/achievement integration,
the full approved screen composition and browser/real-camera verification are still
required. Do not interpret schema readiness as completion of the overhaul.

## Connected choice-player preview (2 December 2026)

`VITE_CURRICULUM_PLAYER_PREVIEW=1` selects the connected learner lesson component;
the flag remains unset for the live app. It loads enrolled material and published
sessions, starts/restores a server run, renders text/video choices through the shared
choice component, and separates selection, Check answer and Continue. Server progress
and pending feedback survive reload. Per-identity/lesson run pointers also restore
final feedback after the active-run query no longer returns a completed attempt.

The adapter can retry a pending response without needing the current question again,
which handles a committed answer whose reply was lost. A pending confirmation blocks
replacement input. Zero hearts prevents graded Check while retaining feedback,
material and Practice/recovery access. Heart updates notify the shared workspace.
Material-only acknowledgement is available without hearts. Existing layout and
shared skeleton, markdown, video/choice and button controls are reused.

This preview currently connects choices only. Matching, sequencing and camera display
an honest unavailable message and keep their attempts saved; those player controls,
full approved screen composition and browser end-to-end/visual checks remain pending.
Sanitized learner projections now retain mapped prompt/option video references while
omitting correctness keys. The backend's 78 tests and full client suite pass, including
the added pending-feedback recovery adapter test. No live flags or database changed.

## Explicit material-only completion

The gated `POST /api/me/curriculum/lessons/:id/material` endpoint now acknowledges
published enrolled material-only lessons without requiring or consuming hearts.
It uses legacy material run/progress references, preserving existing award and
achievement consumers rather than inventing an empty exercise revision. An active
legacy material run is recovered; completed material remains complete. The original
lesson XP is credited only on first completion. Repeat request IDs and new IDs
after completion return the existing completed run without another reward/run.
Lessons containing questions or a published new session reject this action.

The existing learner material page can call this endpoint through the new adapter
under `VITE_CURRICULUM_MATERIAL_PREVIEW=1`; the flag defaults off. It restores the
saved server result and permits material acknowledgement at zero hearts. Existing
layout, skeleton, materials and controls are reused. Both frontend preview and
backend rollout flags must remain unset for the live system until cutover is ready.

All 78 server tests pass, including zero-heart completion, one-time XP, retry IDs,
enrollment rejection and rejecting graded content. The client build passes.
The remaining exercise player screens, material hierarchy mapping/access policy and
deployment cutover are still unfinished; this is not the full learner UI switch.

## Staged backfill and client transport

`backfillCurriculum` now stages unpublished compatibility units/sessions and private
revisions using deterministic mapping IDs. Legacy run IDs, question/option IDs,
committed outcomes, queue order, start/completion times and frozen per-run XP survive.
Current lesson allocation gets a separate revision for future starts. Known run
access seeds durable unlocks. The source ledger, responses, progress and heart
balances are untouched; pre/post inventory and heart comparisons enforce this.

The caller must stop legacy writers and run the service in one transaction. Source
tables are locked while staging. Retry is idempotent only against unchanged source;
changed snapshots or run state cause reconciliation errors rather than overwrite.
Material-only lessons are reported for separate handling, not silently converted to
successful empty exercises. Definitions stay unpublished; this is not a deployment
command or a complete migration/cutover procedure. Historical unlinked responses
remain in their existing tables.

The client now has a backend adapter for course/lesson/run reads and
start/answer/Continue requests. Pending UUIDs survive a lost reply and adapter
recreation when storage is supplied; keys are scoped by registered/guest identity.
Changing an unconfirmed response is blocked until recovery. It performs no local
grading. The approved screen components are not connected to this adapter yet.

Verification: all 77 server tests pass, including staging retries and refusal of
source drift. The client adapter regression passes for lost replies, unchanged
submission identity and account isolation. No live backfill or migration was run.

## Cross-lesson and cross-unit unlock enforcement

Latest progression change supersedes the earlier within-lesson-only limitation.
Published sessions follow unit position, lesson order and session position. Start
checks earlier required published sessions across the course. Completion durably
grants newly eligible sessions in the same transaction. Existing unlocks and
completed sessions retain access after insertion or reorder; publication still
gates delivery and grading independently.

Unmapped earlier published lessons block new access unless their legacy material
completion exists. This conservative transition rule does not replace explicit
lesson/unit ownership or material-only authoring. No legacy lesson facts or new
milestone bonuses are written by this service.

All 76 server tests pass, including an earlier-unit blocker, completion opening
the next lesson/unit and inserted required work preserving the saved unlock.
Legacy backfill and learner UI integration remain unfinished. The live database
is untouched and the rollout flag remains disabled.

## Current coverage and backfill preflight

Authenticated `GET /api/me/curriculum/courses/:id` now rolls required session
coverage into lesson, unit and course completion. Optional exercises do not block
coverage. This is current coverage, not a rewrite of historical lesson completion
or awards. Empty courses/units cannot complete implicitly. Material-only lessons
need explicit material completion. The current schema still derives lesson/unit
membership through sessions, so unassociated published lessons or lessons spanning
multiple units mark mapping incomplete and prevent a course-complete result.
Explicit lesson/unit ownership and cross-lesson unlock enforcement remain required.

`curriculumInventory.ts` adds a read-only legacy preflight for curriculum counts,
active/material runs, invalid answer links, unlinked responses, ledger rows/totals
and heart-account counts. It does not execute a backfill, contact the live database,
or treat unlinked historical responses as disposable. The cutover must take this
inventory in a consistent transaction and reconcile source identities and values.

Coverage regression tests include optional/required changes, empty content and
material-only behavior. Disposable SQL/HTTP checks verify enrollment isolation,
unfinished required coverage and read-only ledger preservation in the inventory.

## Recognition submission integration

The disabled curriculum rollout now includes private recognition sessions, JPEG
frame processing, explicit capture and evidence-based answer submission. Camera
sessions and opaque captures bind the authenticated owner, run, question and queue
version. Model results come exclusively through the private recognition transport;
client labels/confidence are never accepted as grades. Frames do not deduct hearts.
Only an explicit submitted supported wrong capture deducts a heart and requeues.
Fingerspelling accumulates observed letters including wrong letters, with release
required between identical letters; current J/Z restrictions remain.

Unsubmitted captures expire after one minute and require recent stable detection.
The registry stores no camera frames. Once committed, the database event provides
idempotent recovery even if capture evidence expires or the server restarts. Camera
restart/permission is still required to produce a new unsubmitted answer. Capability
checks block unsupported targets before a new run starts.

New gated routes: POST `/api/me/curriculum-camera` with `run_id`; POST
`/api/me/curriculum-camera/:id/frames` with JPEG; POST
`/api/me/curriculum-camera/:id/capture`; DELETE `/api/me/curriculum-camera/:id`.
Capture returns an opaque `evidence_id`; the answer contract uses
`answer: { evidenceId }`. Capture sessions are process-local and bounded; committed
progress remains durable. Deployment across workers needs session affinity or a
shared ephemeral store before enabling camera traffic.

This completes the backend capture/submission seam, not the full overhaul. Legacy
database mapping/backfill, broader progression, authoring publication validation,
approved learner UI connection and real-camera end-to-end checks remain unfinished.
The rollout flag stays off and no live migration has been run.

Latest slice: durable within-lesson exercise progression is implemented using
`curriculum_unlocks`. Start checks required published predecessors, and completion
grants eligible siblings atomically. Prior unlocks survive reorder/insertion;
publication still gates reads/submissions. Guest templates receive the empty unlock
table without copying registered learner facts. Tests cover locked successors and
completion granting their unlock. Lesson/unit/course progression, legacy backfill
and trusted recognition capture remain unfinished; writes stay disabled by default.

1 December 2026. In progress; additive migration generated, not applied to the live
database. No write API cutover yet.

The server transition contract is implemented in `server/src/curriculumAttempt.ts`.
It handles correction queues, repeated heart deductions, submission deduplication,
stale-version rejection, feedback acknowledgement, completion and first accuracy.
The caller must grade against a private pinned key; `correct` is an internal value,
never a trusted client assertion. Duplicate submissions return their original outcome
alongside current state without applying another deduction.

The contract is deliberately not mounted on existing lesson endpoints. Those endpoints
still finalize lesson runs after each question has an answer, including wrong ones.
Switching only that condition would leave incompatible attempts and reward behavior.

The second implementation slice adds four server-only shadow tables, a generated
Drizzle migration/snapshot, immutable revision protection and ancestry checks.
`curriculumStore.ts` saves a graded transition and heart deduction in the caller's
native SQL transaction, using heart-account then run locking. It rechecks ownership,
enrollment and publication on submission, pins keys through the revision reference,
and supports persisted feedback acknowledgement. Grading rejects malformed choices,
incomplete/duplicate matching pairs and invalid sequence tile sets. Learner projections
omit answer keys. No runtime ORM adapter was introduced.

The write operations are internal integration seams. The new
structures intentionally start empty: existing writers do not yet populate them.
No learner progress or XP is copied, reset or newly credited. Revision JSON is an
immutable delivery snapshot, not the future editable question/option authoring model.
Camera and fingerspelling require trusted recognition evidence and are not accepted
by the initial choice/matching/sequencing grader.

Remaining integration: relational question/option authoring and type/media publication
validation, legacy
inventory and mapping/backfill, start/answer endpoints and completion finalization,
shared heart service integration, existing XP claim preservation,
recognition evidence, access/publication policies and disposable-database migration
checks. No production migration should be requested from this partial foundation.

## Third implementation slice

- `curriculumLegacy.ts` provides deterministic run-state conversion. Saved correct
  answers stay resolved; unanswered questions precede saved mistakes. Existing
  completed runs retain completion despite wrong answers. Frozen question XP is
  returned unchanged; mapping emits no awards or heart mutations. Material-only,
  duplicate and inconsistent runs require reconciliation. This is a tested mapper,
  not an executed backfill or automatic cutover.
- Guest stores upgrade older templates to the shadow schema and copy published
  units, sessions and private revisions from the same read-only catalog transaction.
  They never copy registered learner runs. Sources without the migration remain
  compatible. Keys stay inside the isolated server-side store.
- Authenticated read endpoints at `GET /api/me/curriculum/lessons/:id` and
  `GET /api/me/curriculum/runs/:id` enforce enrollment, publication and ancestry.
  The run view exposes progress, first accuracy, pending feedback and a sanitized
  current question; internal events/digests and private keys are omitted. Missing
  schema returns a controlled 503; unknown, foreign or inactive content returns 404.
- Wrong answers from full hearts reset the regeneration anchor before deduction,
  matching the existing heart service. Shared heart regeneration remains supplied
  by the transaction caller.

The old player and grading routes remain active. No new start/answer endpoint is
mounted: reward finalization and recognition evidence must be integrated atomically
before accepting new learner writes. The data mapper still needs database inventory,
persistent mapping identities and cutover guards against ongoing legacy writers.

## Attempt creation

`startCurriculumRun` now locks the shared heart account and enrollment, checks
published ancestry, recovers an existing active run, and pins the latest immutable
revision for a new run. A repeated start ID returns its existing run; reuse across
enrollments/sessions is rejected. Starting with zero hearts creates no run, while
restoring an already active run remains possible for the recovery screen. Unsupported
recognition revisions are blocked until evidence integration is implemented.

The database regression now creates its run through this service and checks repeated
starts and alternate start IDs produce only one active run. This internal service
does not expose a public start route before reward/progression cutover is ready.

## Reward and submission integration

The next additive migration extends `xp_awards`, preserving the single ledger.
Final completion now inserts eligible first-question claims or a replay total in
the same transaction as the final answer. Unique indexes, completion/ownership
checks and retry handling prevent duplicate awards. Prior legacy first claims,
including zero-valued claims, suppress equivalent new first rewards. The pinned
question snapshot supplies `xpValue`; replay mode is frozen at start and retains
the proposed 25-percent session-total floor. No new bonus schedule is introduced.

Write endpoints are implemented but disabled by default:

- `POST /api/me/curriculum/sessions/:id/start`: `start_id` UUID.
- `POST /api/me/curriculum/runs/:id/answer`: `submission_id` UUID, `question_id`,
  expected `version`, and a type-specific `answer` object.
- `POST /api/me/curriculum/runs/:id/continue`: expected `version`.

They use the shared heart service and owner-scoped learner connection. Responses
contain IDs, version, correctness, hearts and actual run XP without private keys.
They require `ASIGNX_CURRICULUM_WRITES=1`; leave it unset until legacy backfill,
publication/type/media validation, progression and recognition evidence integration
are complete. This is a development rollout switch, not a declaration of readiness.
Guest template upgrades include the ledger extension. No migration was applied
to the live database and the existing player continues using legacy endpoints.

Database tests exercise first reward, final-answer retry, replay reward, mixed-source
rejection and the HTTP start/answer/Continue contracts. Recognition remains blocked
for new starts until server-owned evidence integration is ready.

Verification: TypeScript build and all 71 server tests passed. The disposable
PostgreSQL suite applies every migration and exercises persistent corrections,
duplicate retry, enrollment ownership, feedback acknowledgement, final completion,
key access denial, immutable revisions, ancestry checks and active-run uniqueness.
Existing guest, ledger, deletion and database codec regression checks also passed.
The third slice additionally tests legacy-state conversion and HTTP restoration,
foreign-owner rejection, unpublished-session rejection and answer-key omission.
The live database was not contacted. Current API readiness deliberately retains
its existing table requirements until cutover.

## Connected question creation and media controls

The gated admin editor now creates questions in all five interaction families,
including true/false as a choice format. It edits item labels, selects published
sign-library videos, configures matching pairs and sequence order, and reorders
questions without regenerating identities. New questions default to zero XP and
incomplete prompts, requiring the administrator to author content before a valid
save/publication. Server validation remains authoritative. Shared controls and
existing admin styling are reused; the new scoped design guidance is Pending
consistency review. Unit/lesson/session creation and hierarchy reorder controls,
image authoring and actual browser visual review remain unfinished.

## Hierarchy creation and ordering

The connected admin editor now creates draft units, lessons and exercise sessions.
Creation preserves client-supplied UUIDs on retry and rejects conflicting reuse.
Parent locks serialize order allocation. Lesson creation assigns its explicit unit
mapping; sessions inherit that mapping. New records stay unpublished and do not
change learner XP/history. Hierarchy ordering requires the complete expected prior
order and exact identity set; temporary positive positions avoid unique-order clashes,
then final positions commit in one transaction. A retry whose desired order is
already saved returns the current result. No IDs, awards or unlocks are regenerated.

The UI reuses shared selects, admin surfaces and existing primary/secondary buttons.
Structural controls are disabled during unsaved question edits, pending creation
keeps its identity and retries, and successful actions use the universal success
toast. The scoped design guidance remains Pending consistency review. Image media,
first-publication workflow and actual browser visual/end-to-end review remain pending.

## First-publication controls and opening the review site

The admin editor now exposes unit/lesson publication and archival with expected
prior-state checks. Published ancestors are required before publishing a child.
An exercise's first Publish action runs the existing revision/media/XP validation.
Material-only completion rejects lessons containing any exercise definition, including
unpublished drafts, so unfinished graded content cannot be bypassed as material.
SQL/HTTP regressions cover stale state, archival and parent publication blocking.

The navigable review site remains separate from the database-backed rollout:
`cd client; npm run dev:learn-preview` opens its printed local address. It uses sample
content/local progress and simulated camera/media. The connected workspace requires
the additive migrations, staged/published content and gated server/frontend rollout;
starting the review site does not complete or activate those steps. Image authoring
and connected browser/real-camera validation are still outstanding.

## Approved sign-image library

The new private image bucket accepts PNG/JPEG/WebP up to 5 MB. Admin insert policy
is separate from published-asset reads; no update/delete policy is added. Registered
image records link an immutable object path to a published sign. Registration checks
storage MIME/size, label and identity. Publication accepts only registered published
image references and rejects simultaneous image/video content on one option.
The admin upload/selection controls and signed-image learner rendering are connected.
Guest templates and snapshots include published image metadata without learner data.
Actual hosted upload, signed URL and browser visual checks remain required; no live
bucket or migration was created by this development work.

## Connected component browser review (2 December 2026)

A headless Edge harness rendered the actual admin and learner components, with
local fixture authentication/API responses. The harness includes the application's
global design system and page styles; it does not contact Supabase or grade against
a live database. Six layout checks cover both components at 1440, 768 and 390 pixels.
No horizontal overflow or runtime JavaScript exceptions were observed. Browser
click-through covered admin revision save, a wrong choice, reload, a lost answer
reply, retry without a second heart deduction, Continue and completed results.
The separate SQL regression suite remains the evidence for backend transactions.

Screenshots were opened. Review corrected the harness's initially missing global
stylesheet, then fixed application form classes and radio-label alignment, and
replaced internal interaction identifiers with user-facing labels. These are scoped
corrections using existing form/button tokens, not approval of the full compiled
curriculum design guide or evidence for the unchanged dashboard shell.

Hosted image upload/signed URL checks and physical camera recognition remain blocked
by the unapplied hosted migration/bucket and lack of an authenticated browser/test
camera connection. No credentials, hosted objects, database migrations or live flags
were changed by this review. The existing native browser bridge was unavailable;
headless fixture verification is not a substitute for those hosted checks.

## Native PostgreSQL restored-copy verification

A real restored application backup now passes migrations, dry-run rollback,
unpublished staging and identical repeat staging. It staged 20 sessions and 22 runs;
original ledger, run and progress records and heart balances were preserved. This
caught and corrected double JSON encoding in curriculum snapshot/state writes by
binding serialized JSON as text before casting to JSONB. Embedded database tests
alone had not detected the driver-specific issue. The standalone native rehearsal
is retained as `npm run db:rehearse-curriculum`; it only uses a disposable local
cluster and the local recovery copy. Hosted media/camera and current live-data
reconciliation remain unverified. No live migration or rollout flag was changed.

# Empty-content readiness — 2 December 2026

User-requested table naming: `units` replaces `curriculum_units` through the forward
rename migration `20261202115009_rename_curriculum_units`. Runtime queries, schema
metadata, guest snapshots and tests now use `units`. Old guest templates are upgraded
before loading snapshots. The table retains its five existing columns and stable
IDs; historical migrations are unchanged. Trigger function bodies are replaced to
reference the renamed table. No hosted migration or unit creation was performed.

Rename verification: all 84 server tests passed, including a populated rename
regression. Drizzle reports no schema differences. The native PostgreSQL restored-copy
rehearsal also passed migration, rollback, staging/repeat staging and original-data
preservation, then stopped its disposable server. This local verification does not
apply migrations or import content into Supabase.

Authenticated catalog and dashboard entry screens now share a native-SQL curriculum
catalog summary. With the player flag enabled, the dashboard requests
`/me/dashboard?curriculum=1`; catalog and post-enrollment refresh use
`/me/curriculum/catalog`. Counts include only lessons mapped under published units,
and required-session completion is checked for the requesting learner. Empty units,
unmapped published lessons and draft exercise lessons prevent a false course-complete
label. Archived enrolled courses remain unavailable rather than becoming enrollable.
Historical lesson/XP/achievement metrics are retained and labelled separately.
The catalog uses shared loading skeletons, exposes unit/lesson counts and refreshes
current coverage after enrollment. The default legacy dashboard contract is retained.

Verification: the full 83-test server suite and full client suite passed, as did
the combined-flag frontend build. Additional database assertions compare catalog
coverage with the course reader, including required-session completion, unpublished
exercises and per-user isolation. Fixture-backed browser checks passed 12 layouts
(empty/populated dashboard and catalog at 1440/768/390 pixels), enrollment refresh
and progress labels without JavaScript errors. A browser-detected catalog loading
error was corrected before the passing run. Phone screenshot review prompted a
two-column enrolled-course row with the action below the title/progress.
This adds no schema migration, seeds no content and changes no hosted flags.

The curriculum player flag also selects the connected course view, grouping
published lessons under published units in their stored order. Its API includes
public titles and material-only eligibility, while draft exercises stay private.
An existing historical material completion no longer marks a lesson currently
awaiting draft exercise publication as covered. Empty courses/units have explicit
messages and no fabricated start action. No curriculum is imported by this view.

Course-view verification: 83 server tests passed, including the published title,
draft privacy and material eligibility regression. The frontend built with both
preview flags. Fixture-backed browser checks passed populated and empty course
layouts at 1440/768/390 pixels with unit navigation and no JavaScript errors;
the mobile populated screenshot was reviewed. Hosted activation is still pending.

The connected curriculum editor now includes a lesson material form using the shared
Markdown editor. Admins can edit title, reading material and lesson XP budget from
the new hierarchy. Published lessons require archival before these edits. The API
locks the lesson, rejects stale expected values and rejects a budget below the sum
of published exercise rewards. This uses existing lesson columns; no additional
migration or seeded content is needed. Existing attempt snapshots and awards are
not rewritten by a material edit.

Verification: all 82 server tests, the full client suite and the combined-flag
frontend build passed. The fixture-backed browser check passed six layouts across
1440/768/390 widths, empty-admin guidance, lesson-material save, revision save and
the learner wrong-answer/reload/lost-reply/completion flow without JavaScript errors.
The mobile material-editor screenshot was inspected. These checks do not verify
hosted authentication, real storage uploads or physical-camera recognition.

The installation scope excludes seeding or importing curriculum. Admin authoring
now explains empty units and lessons and points to the existing creation form.
The learner lesson contract explicitly reports material-only eligibility based on
both legacy exercises and new sessions, including drafts. A lesson awaiting exercise
publication no longer offers a material acknowledgement that the server rejects.
Initial lesson load failures stop the loading skeleton and retain the retry action.
No hosted migration, content import or activation was performed for this change.

## Latest-structure text importing — 2 December 2026

Manual text importing now writes explicit courses → units → lessons → exercises →
exercise_questions and question_options, with immutable exercise_revisions. It
supports all five answer families, true/false as choices, published sign media,
optional sessions, reading-only lessons and a shared lesson XP budget. Legacy
lesson-only input remains supported. Preview is read-only; saving is atomic and
request-ID protected. No schema change, automatic archival conversion or seed occurs.

The guest trial in docs/samples/ASignLearn-Guest-Trial.txt has two units, four lessons,
five exercises and ten questions with a 30 XP budget. The separate video trial uses
published A/B demonstrations for media choice, matching and sequencing. See the
format guide for publication and fresh guest-session steps.

Verification: 93 server tests passed, including nested imports, preview without
writes, late-failure rollback, append ordering, duplicate requests, all five
question families and complete guest sample playthrough with requeue/hearts/XP
isolation. Full client checks and production build passed. Headless Edge exercised
the actual import form, preview and draft save at 1440/768/390px with no horizontal
overflow or JavaScript exceptions. All database verification used isolated PGlite
fixtures; the sample was not inserted or published in the hosted database.
