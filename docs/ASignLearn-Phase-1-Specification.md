# ASignLearn overhaul: phase 1 specification

Date: 1 December 2026 (Asia/Manila). Source: Xian's curriculum proposal and subsequent decisions in this conversation.

Status: Phase 1 planning deliverable. Confirmed rules below are requirements; recommendations are identified for review. This document describes target behavior, not features already deployed. No database migration or runtime behavior is introduced by this document.

## 1. Scope and authority

The source proposal is [ASignLearn_Curriculum_Overhaul.md](https://chatgpt.com/library?file_id=libfile_921e24921db4819196313e063c093b8c&account_id=personal). Later user decisions override its illustrative passing-score and optional-resume fields.

Confirmed hierarchy: `courses → units → lessons → exercises → exercise_questions → question_options`, with options only where applicable. An exercise is a session definition; an attempt is one learner's run through it. ASL is the only sign language. Stable identity is independent of position.

Phase 1 reconciles the current implementation, specifies interactions and persistence, proposes reward and migration contracts, and records acceptance scenarios. Screen previews belong to phase 2; schema/backend/authoring/player implementation follows in the later agreed phases. Use the project's Drizzle migration tooling and native postgres.js runtime client.

## 2. Decision register

| ID | Decision | Status |
|---|---|---|
| D01 | Exercises have completed/incomplete progression. Resolve every question correctly to complete; no percentage passing threshold. | Confirmed by user |
| D02 | A submitted wrong answer moves that question to the end of the remaining queue. Each later wrong submission does so again. | Confirmed by user |
| D03 | Every graded wrong submission costs one heart, including repeated mistakes on requeued questions. | Confirmed by user |
| D04 | Preserve unfinished attempts on leaving, browser refresh/close, and zero hearts. Restore the same attempt when returning. | Confirmed by user; supersedes no-resume and abandon-on-leave suggestions |
| D05 | Retain current heart capacity, regeneration, and restoration rules for now. | Confirmed by user |
| D06 | Reordering preserves completion, awards, and previously unlocked access; beta hard deletion removes owned test dependencies. | Confirmed curriculum direction |
| R01 | Submit explicitly, show feedback, then advance using Continue. | Recommended; review with previews |
| R02 | Track first-answer accuracy and perfect performance separately from eventual completion. | Recommended |
| R03 | Use a sequential recommended path with durable unlock records, plus required/optional exercises. | Recommended implementation of curriculum direction |
| R04 | Keep the lesson XP budget for the initial release and defer new milestone bonuses; use the reward policy in section 7. | Recommended; reward details require review |
| R05 | Preserve legacy data using the mapping in section 9, including historical completions. | Recommended migration; validate against database inventory before applying |
| R06 | Use immutable published revisions and attempt snapshots, with the per-type contracts in section 6. | Recommended technical design |

No 80% passing score, destructive reset, or artificial question-count requirement is authorized here. Explicit Leave navigates away while preserving the attempt; it must not silently abandon it. A separate discard/restart feature is outside the initial flow.

## 3. Repository audit

Audit baseline: local `develop` checkout on 1 December 2026; clean working tree before this documentation work. These are source observations, not a live Supabase inspection.

| Component | Current evidence | Required adaptation |
|---|---|---|
| Curriculum schema | [app.ts](../server/src/db/schema/app.ts): lessons reference courses; exercises store individual questions; exercise_options store choices. | Introduce units and session definitions; redirect question/option relationships. |
| Attempts | app.ts and [gamification.ts](../server/src/gamification.ts): lesson_runs, lesson_run_questions, exercise_attempts. A run slot has one attempt_id. | Exercise-scoped runs and multiple response events per question; persistent correction queue. |
| Completion | gamification.ts finalizes after every slot has an answer, including wrong answers. | Finalize only when every question is resolved correctly in that run. |
| Hearts/practice | Three hearts, one regenerates every 1,800 seconds; three successful Practice questions restore one heart up to the cap. | Retain those rules; wrong requeued graded answers also consume hearts. Practice remains heart-free. |
| XP | gamification.ts uses lesson budgets, weighted allocation, first-question claims and 25% replay rewards. | Preserve ledger history and idempotency while adapting reward scope and references. |
| Camera | [lessonRecognition.ts](../server/src/lessonRecognition.ts): current mismatches are heart-free; recognition sessions are transient. | Distinguish captured submissions from continuous detection feedback. Save assessment outcomes and run position durably. |
| Authoring | [courseAuthoring.ts](../server/src/courseAuthoring.ts), [admin.ts](../server/src/admin.ts): max ten questions per lesson; draft save rebuilds question IDs; reorder rejects used content. | Remove the universal ten-question curriculum restriction; preserve IDs for ordinary edits/reorders; support all hierarchy levels. Use bounded request sizes. |
| Question UI | ExerciseEditor supports question/option videos under Multiple choice; ExerciseChoices renders them. | Reuse media interactions; add typed/image/matching/sequencing controls. |
| Access | Current policies and many SQL joins derive access through lessons.course_id. | Follow unit ancestry at every read, submit, recognition, practice, and admin boundary. |
| Guests | [guestDatabase.ts](../server/src/db/guestDatabase.ts), [guests.ts](../server/src/guests.ts): isolated PGlite catalog and one-hour idle guest sessions. | Include new hierarchy in the snapshot; preserve isolation and communicate session expiry. |
| Achievements | Migration 20261127160000_badge_collections computes perfect lessons from lesson_runs and courses from published lesson completion. | Keep metrics at their named level; exercise completions must not count as lessons. |
| Leaderboard | Earlier conversation covers a leaderboard, but its source files and migrations are absent in this checkout. | Reconcile the integration branch before implementing its reward queries. Do not recreate a separate XP ledger. |
| Documentation | server/README.md still describes a historical 23-table model; current app.ts defines 19 tables. | Treat source/migrations as the audit baseline; update runtime/schema documentation during implementation. |

Also inspect custom SQL triggers, grants, publication checks, immutable award guards, guest templates, fixtures, readiness checks, imports, and deletion behavior. Updating TypeScript schema alone cannot update these dependencies.

## 4. Exercise attempt behavior

### Queue and submission

At start, the server pins the published exercise revision, its question revisions, canonical question order, delivered option order, reward schedule, and unresolved queue. There is at most one active attempt per learner enrollment and exercise.

1. Accept a response only for the queue head and its current occurrence/version.
2. Validate and grade on the server, using the pinned answer key.
3. Correct: remove the head and mark the question resolved.
4. Wrong: deduct one heart and move the head to the tail once. It remains unresolved.
5. Save the response, heart change, queue change, feedback and any final completion/reward in one transaction.
6. Show the saved feedback. Continue acknowledges it and displays the new queue head; Continue does not grade or deduct hearts.
7. An empty queue completes the run exactly once. New runs must contain questions; a material-only lesson uses an explicit material completion action instead of an empty graded session.

Only one unresolved queue entry exists per question. If the last unresolved question is wrong, it remains the head after feedback. Progress is `resolved unique questions / total questions`; incorrect submissions do not advance the completion bar.

Example with three starting hearts:

| Action | Remaining queue | Hearts | Resolved |
|---|---|---:|---:|
| Start | A, B, C | 3 | 0/3 |
| A wrong | B, C, A | 2 | 0/3 |
| B correct | C, A | 2 | 1/3 |
| C correct | A | 2 | 2/3 |
| A wrong again | A | 1 | 2/3 |
| A correct | empty | 1 | 3/3 |

This completes with two mistakes and first-answer accuracy 2/3. It is not perfect.

### Persistence and recovery

| Event | Required behavior |
|---|---|
| Refresh, close, explicit Leave, or navigate elsewhere | Preserve the attempt and last committed state. No heart refund. |
| Return with hearts | Restore the queue and unacknowledged feedback; never replay an already committed submission. |
| Return with zero hearts | Show saved progress and recovery options; block new graded submissions. |
| Restore a heart through elapsed time or Practice | Continue the same attempt from its saved queue. |
| Submitted response loses its network reply | Retry with the same submission UUID and payload; recover the original outcome without another deduction or queue move. |
| Unsaved draft text/drag arrangement/camera frame interrupted | Restore the last committed state. Unsaved input and camera footage are not part of the persistence guarantee. |
| Two tabs submit concurrently | Lock the attempt and heart account; commit one transition, reject stale distinct submissions and return current state. |
| Content revised while active | Continue against pinned content; do not change the existing answer key. |
| Exercise or ancestor archived | Preserve the attempt/history and XP, block graded access while inactive, and explain availability. Ordinary archiving does not delete records. |
| Beta hard deletion | Remove only owned dependencies under the approved deletion policy; shared signs and unrelated awards survive. |

The server is authoritative. Each response has its own UUID, attempt ID, question ID and expected queue version. Reuse of a UUID with a different payload is a conflict. A fresh wrong answer to the same requeued question uses a new response UUID. Invalid payloads, stale responses, service failures and zero-heart rejections are not graded mistakes.

Recommended stored attempt facts: identity/enrollment/exercise/revision, status, start/completion timestamps, queue version and unresolved order, resolved question IDs, frozen option order/XP, first outcomes, response history, and feedback acknowledgement. Use normalized ownership references and validated structured fields as appropriate; avoid independent duplicate balances.

Registered learner attempts survive browser closure and server restarts. Guest recovery remains limited to the valid isolated guest session: the current one-hour idle expiry, explicit guest logout and process-local store lifetime still apply. Do not promise permanent guest persistence or write guest answers into registered learner data. Restoring a camera question requires starting the camera again with permission; restart its unsubmitted capture while retaining already committed questions.

## 5. Hearts, accuracy and progression

Heart rules retained: capacity three; regenerate one every 30 minutes, up to three; successful Practice restores one up to capacity, once per round; Practice mistakes do not consume hearts. Existing Practice eligibility comes from completed lessons and selectable questions. Test first-course zero-heart recovery and keep time regeneration available if there are no eligible Practice questions.

Every genuine incorrect graded response costs one heart, including corrections. Camera detections are not automatically graded responses: permission errors, no hand, low confidence, service failures and transient mismatches are feedback. Recommended camera interaction: capture stable server evidence, let the learner submit it, then grade that submission once. A submitted supported wrong sign costs one heart and requeues the question. This requires a change from the current automatic camera grading workflow; previews must show the distinction. Frames and browser-provided confidence cannot serve as trusted answer assertions.

First-answer accuracy is correct first responses divided by unique questions. Overall response accuracy may also be shown with a clear label. Perfect means zero graded mistakes in that completed attempt. Service errors are excluded. Recommended perfect-lesson metric: each required exercise has at least one perfect completed attempt; exercise runs must not inflate the existing perfect_lessons metric. Existing earned badges remain recorded.

Recommended progression: first required exercise available; subsequent required exercises unlock after their predecessor completes. All required exercises complete the lesson; required lessons complete the unit and course. Learning materials remain accessible for eligible unlocked lessons without hearts. Optional activities do not block progression. Record first unlocks durably so reordering cannot relock content. New required content changes current completion but never erases historical awards/completion timestamps. Recommend the earliest unfinished, available required activity; label an existing attempt Continue.

Moving content across parents has additional enrollment and XP ownership consequences. Initial authoring should support sibling reordering and insertion; defer moves of used content across parents until a separately verified mapping exists. Duplicates receive new IDs and no inherited learner history.

## 6. Proposed question and answer contract

All types share stable ID/revision, instruction, optional prompt media, ordering and an assigned XP value. Learner payloads omit correctness flags, accepted answers, matching keys and expected sequences until permitted feedback/review. Correctness always comes from server grading.

Revision: 1 December 2026. Source: Xian's approved ASL-focused interaction refinement.
This replaces the original nine-type proposal for the initial release. Five interaction
families remain; multiple choice and true/false continue testing material comprehension.

| Target family | Definition / protected answer data | Learner response | Initial grading |
|---|---|---|---|
| multiple_choice | One correct option; text, image or video options; optional prompt demonstration. True/false is a two-option format in this family. | selected_option_id | Selected ID matches the private key |
| matching | Unique items and private pair mapping; at least one side contains sign images/videos | pairs of item IDs | All pairs correct; one graded submission for the whole set |
| sequencing | Distinct tile-instance IDs and private ordered list; order fingerspelling videos, or watch a fingerspelled sequence and order letter tiles | ordered_item_ids | Exact intended sequence; repeated letters have distinct tile IDs |
| camera | Supported sign ID and recognition/capture policy | server evidence reference | Verify stable supported target and ownership before grading |
| fingerspelling | Target word and supported sequence policy | server evidence reference | Verify ordered letter sequence and repetition-release logic |

Comprehension questions may be entirely text-based. Keep multiple choice and
true/false; remove standalone typed-response questions from the initial release.
Image/video answers are media variants of the same choice interaction, not separate
assessment engines. Moving signs need video rather than a static image. Matching
must involve ASL media; uppercase-to-lowercase letter matching is removed. Sequencing
is scoped to fingerspelling, not unreviewed lexical-sign sentence arrangement.

Recommended storage: relational questions/options/media references plus private, type-discriminated validated JSONB for pair keys and sequence keys. Responses use a validated per-type structured payload. Ordinary option truth can retain relational correctness. Enforce schemas on server writes/publication, use database type/check constraints, and protect key columns/tables through grants/RLS. Avoid an unvalidated universal JSON blob or duplicate sign/video URLs. Phase 3 must include the precise SQL constraints and field names.

Legacy mappings: choice → multiple_choice; watch_choice → multiple_choice with video prompt; video_choice → multiple_choice with video options; boolean → multiple_choice with true/false format; recognition → camera; fingerspelling → fingerspelling. Preserve existing question/option IDs and historical answer semantics through these format mappings. Legacy mixed text/video options remain representable; do not silently discard media. Any historical typed records remain historical; removing a format from new authoring does not authorize deleting old answers.

Existing fingerspelling validation excludes J and Z (`^[A-IK-Y]{1,20}$`). The proposal's A–Z scope is a target, not proof of deployed motion recognition support. Validate actual recognition capabilities, repeated letters, and supported words before publishing assessments. Retain working restrictions until demonstrated support exists. Keyboard-accessible alternatives are required for matching and sequencing controls.

Rollout: migrate working choice/video/boolean/camera/fingerspelling interactions first, then add image media, ASL matching and fingerspelling sequencing using the same player and response contract. The five families above define the initial target scope. Do not expose unsupported types as publishable placeholders.

## 7. Proposed XP policy and worked example

The following is a recommendation for review, not a newly approved reward schedule.

- Keep xp_awards as the only awarded-XP ledger; preserve all existing row IDs, amounts, times and sources.
- Retain each existing lesson's configured xp_reward as its initial first-completion budget. Allocate across the lesson's published questions, then sum allocations per exercise. Optional question rewards are included within that configured budget, not additional implicit bonuses.
- Preserve the existing allocation behavior for migrated questions: type weights are choice/watch/video 3, boolean 2, camera 5, fingerspelling 6. The current allocator divides budget between type groups then between questions in each group. Use its deterministic largest-remainder rounding. Proposed new group weights: matching 4, sequencing 4; image/video choices use the existing choice weight and true/false retains its existing variant weight. Standalone typing has no initial reward category. These weights and new-content budgets need reward review.
- Freeze allocated question XP when starting an attempt. Requeueing and restoring never recalculate it. Reordering changes neither first-claim eligibility nor ledger history.
- Credit eligible first-question awards only when that exercise attempt completes. A corrected question can receive its one first-time award; mistakes affect accuracy/hearts rather than removing that entitlement. Leaving preserves eligibility and grants no extra award.
- Retain the existing 25% replay factor as a proposed initial policy, paid once per completed replay run; floor the exercise total, not each question. Recommend classifying replay by prior exercise completion, rather than the old perfected-lesson condition. A resumed attempt is never a replay. Different new completed replay runs can earn rewards; do not claim this prevents all XP farming. Any daily cap or decay is a separate reward decision.
- Do not add exercise/perfect/lesson/unit/course bonuses in the initial migration. The source proposal's numbers are illustrative. Reserve milestone award kinds and uniqueness rules for a later balanced reward schedule.
- Historical first-claim markers prevent imported questions receiving duplicate first-time rewards. Validate those markers against legacy sources, including zero-value claim rows, before issuing new awards.

Example: lesson budget 30 XP; two exercises of five text-choice questions each. Each question is allocated 3 XP, each exercise totals 15 XP. No other bonuses apply.

| Event | Newly credited XP under this proposal |
|---|---:|
| Complete exercise 1, including corrections | 15 |
| Refresh its results or retry its final submission | 0 |
| Complete exercise 2 | 15 |
| Complete a new replay of exercise 1 | floor(15 × 0.25) = 3 |
| Leave halfway through a new replay | 0 until the same run completes |

Separate source eligibility is needed for first-question awards and replay-run totals. Lock and complete the run, insert ledger rows with unique claim keys, and update progress atomically. Results display actual newly awarded XP plus previously awarded totals where useful; never advertise the budget as guaranteed additional XP for a migrated learner.

Question revision alone must not reset first-claim identity. Adding genuinely new questions or changing a budget requires an explicit published reward schedule; never redistribute already awarded XP or use reorder as a new reward event.

## 8. Target data responsibilities

These are proposed responsibilities; final DDL belongs to phase 3.

| Data | Target responsibility |
|---|---|
| courses / units / lessons | Stable curriculum identity, scoped order, lifecycle and learning materials |
| exercises | Ordered session definitions within a lesson, required flag and publication revision |
| exercise_questions / question_options | Ordered questions, type data, optional choices and asset references |
| exercise_runs | Learner session attempts, pinned revision, queue state and completion |
| question response records | Multiple immutable responses per run/question, grading outcome and submission UUID |
| exercise progress / unlock facts | First completion/perfect/unlock facts keyed by stable learner/content identity |
| lesson_progress | Preserve historical lesson facts; derive current curriculum coverage separately |
| xp_awards | Authoritative award events with appropriate question/run references and uniqueness |
| learner_hearts / Practice | Shared learner heart state and heart restoration; adapt question references |

Prefer immutable published revisions over mutating used keys. Snapshot delivered order, type policy, media references and reward values; private keys remain server-side. A reference to a mutable question row is not a sufficient snapshot. Limit storage duplication by referencing immutable revisions. Preserve or deliberately protect referenced media so historical review does not depend on a replaced asset.

Publication must validate all relevant ancestors, required content and type-compatible answers. Draft/archived ancestors exclude descendants from active delivery. Orders are unique within the correct parent scope; atomic reorder requests include expected prior order/version and reject concurrent changes. Existing frozen-content triggers need narrow ordering/revision-aware replacements, not wholesale removal.

## 9. Proposed migration and integration strategy

Default to preservation. Do not reset beta data or alter applied historical SQL. Use additive, forward migrations and an explicit cutover of API/client contracts.

| Existing records | Recommended mapping |
|---|---|
| Course | Keep ID and cover_config; create one initial unit per course with a recorded mapping. Do not pretend original unit groupings existed. |
| Lesson | Keep ID/materials/sign links and order; associate with the initial unit. |
| Existing lesson question collection | Create one compatibility exercise per lesson, reflecting the current lesson-wide run boundary. This grouping is a migration proposal based on actual behavior, not a newly invented curriculum. |
| Existing exercise (a question) | Copy/move to exercise_questions retaining its UUID as question identity. New session exercises get distinct UUIDs. |
| Existing exercise option | Retain UUID and parent question mapping in question_options. |
| Existing lesson run | Map to its lesson's compatibility exercise run, preserving ID/time/replay metadata and ledger links. |
| Existing exercise_attempt | Preserve as a question response, retaining its UUID and grading evidence. Introduce an explicit run link where evidence exists; retain unlinked legacy history without fabricating it. |
| Existing completed progress/run | Preserve historical completion even when the old run contained wrong answers. New correction rules apply to new/active runs; do not retroactively deduct hearts or revoke awards. |
| Existing active run | Preserve its snapshot XP/order; resolve correct saved responses, retain unanswered questions in order, append previously answered-wrong questions in original order. Do not charge again for old mistakes. Flag incomplete/inconsistent mappings for reconciliation. |
| XP rows and first claims | Keep UUID/amount/time/source and stable question/run mappings. Never insert imported awards as newly earned activity. |
| Practice questions/submissions | Retain IDs and map old exercise references to question identities; preserve valid active restoration rounds. |

For material-only legacy lessons, retain historical completion/XP. Preserve their explicit material completion path; do not fabricate questions, automatically grant exercise success, or lose an active legacy material run.

Migration stages:

1. Inventory schema/journal and registered/guest data with counts, foreign-key checks, run states, legacy award sources and unmappable rows. Take a backup using the existing recovery guide.
2. Prepare mapping tables and shadow structures so old exercise IDs cannot accidentally be interpreted as session IDs. Keep old routes and tables compatible until cutover; do not rename an in-use table without updating all readers.
3. Backfill deterministic, rerunnable mappings. Validate counts, preserved identifiers, sums/timestamps of XP, heart balances and unrelated records. Mapping retries must create neither duplicate units nor awards.
4. Update SQL policies/triggers/grants, application readiness checks, queries, imports and authoring. Regenerate guest templates; do not copy real learner data into them.
5. Validate against fresh and upgraded disposable databases, then follow the reviewed deployment cutover so old writers cannot create unmapped data. Compare counts and invariants immediately before switching.
6. Switch learner/admin routes and verify behavior. Remove compatibility fields/tables only in a later reviewed forward cleanup after rollback/cutover requirements are satisfied.

The live database has not been inspected during phase 1. Concrete backfill exceptions and a production migration command are not deliverables of this phase. Reconcile the missing leaderboard branch before integration; preserve its ledger-based scoring and visibility decisions when available.

## 10. Verification scenarios for implementation

| Scenario | Required evidence |
|---|---|
| Wrong, correct, wrong again | Tail requeue and exactly one heart deducted per distinct wrong submission |
| Lost reply / refresh during save | Same outcome recovered; no second deduction, queue move, completion or reward |
| Wrong last question | Remains pending; no completion before a correct submission |
| Zero hearts then regeneration/Practice | No progress lost; same run continues; restoration awarded at most once |
| Close/Leave/reopen as registered learner | Server restores committed queue/order/feedback; camera remains off until started |
| Expired guest session | Clear session-expired behavior; no promise or leak of permanent registered history |
| Concurrent tabs / stale request | One committed transition; conflicting payload/queue version rejected |
| Reorder / insert required content | IDs, awards and old unlocks preserved; current completion reflects new work |
| Revise / archive | Historical evidence retained; no substituted answer keys; inactive curriculum cannot accept graded answers |
| Duplicate reward / new replay | Unique first claims and run totals enforced; actual credited results shown |
| Migration | Counts, identities, ledger totals/times, historical completions and active runs reconcile |
| Beta delete | Owned dependencies removed; unrelated courses, accounts, shared signs and independent awards retained |
| New interactions | Type validation, malformed payload rejection, protected keys, keyboard access and grading verified |

## 11. Handoff and remaining review

Phase 1 is complete as a reviewable specification and source audit. Confirmed decisions in section 2 are the implementation requirements. Recommendations R01–R06 are concrete proposals, not silently approved features. Before their implementation, review the reward example (especially corrected-answer rewards and repeatable replay XP), compatibility grouping, optional/required progression, perfect-lesson aggregation and immutable revision design.

Phase 2 previews should cover learner home, course/unit path, materials/exercise list, Continue state, every target answer interaction, correct/wrong feedback, repeated-question queue, zero hearts/recovery, completed/results/review, guest expiry, and admin hierarchy editing/publishing. Follow [Design-System.md](Design-System.md) and the requested frontend design guidance when creating UI. Append any new shared design rules as Pending consistency review with source/date/superseded guidance; conduct the compiled design review after development. Phase 1 adds no shared UI rules.
