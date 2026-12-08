# ASignLearn active schema

9 December 2026. Authoritative target includes the relational transition, sign-library images and streaks derived from exercise attempts.
This supersedes the parallel curriculum-table proposal and earlier table-count
estimates. There are **23 active application tables**. Supabase manages `auth.users`
and Storage separately. The private learning archive is preservation storage,
not a second active curriculum.

## Content and identity

| Table | Columns |
|---|---|
| profiles | id → auth.users, display_name, role, timezone, avatar, featured_achievements, leaderboard_visible, created_at, updated_at |
| signs | id, gloss, meaning, category, instructions, demo_path, media_previews, is_published, created_at |
| sign_images | id, sign_id, image_path, label (optional), alt_text, sort_order, created_at |
| courses | id, title, description, cover_config, is_published, created_at |
| units | id, course_id, title, sort_order, is_published |
| lessons | id, unit_id, title, content, sort_order, xp_reward, is_published |
| lesson_signs | lesson_id, sign_id, sort_order |
| exercises | id, lesson_id, title, sort_order, is_required, is_published |
| exercise_questions | id, exercise_id, answer_type, prompt, sign_id, target_word, answer_config, xp_value, sort_order, active |
| question_options | id, question_id, option_text, sign_id, is_correct, sort_order, active |

Each content node has one direct parent; lessons no longer duplicate course
ownership or use a separate unit-mapping table. Positive order is unique within
the parent. The `active` flag preserves question/choice identities used by older
attempts while distinguishing current authoring rows. Inactive questions/options
are not offered as new content.

Question/option identifiers are stable text keys; the editor creates UUID strings.
Other standalone record IDs are UUIDs. Question types are multiple choice (including
true/false and video variants), ASL matching, sequencing, camera and fingerspelling.
Optional `answer_config` data holds interaction-specific keys and media metadata;
ordinary choices and their correctness are stored in `question_options`.
Server-only answer keys are never projected to learners.

The additive sign-library migration adds `sign_images`: zero to 20 ordered images
per sign, optional administrator labels and required accessible descriptions.
Existing demonstration videos remain on `signs.demo_path`. Image-only, video-only
and combined demonstrations work in linked lesson material. Image question options
remain deferred; there is no curriculum-specific image registry.

```mermaid
erDiagram
    courses ||--o{ units : contains
    units ||--o{ lessons : contains
    lessons ||--o{ exercises : contains
    exercises ||--o{ exercise_questions : contains
    exercise_questions ||--o{ question_options : offers
    lessons ||--o{ lesson_signs : links
    signs ||--o{ sign_images : demonstrates
    signs ||--o{ lesson_signs : illustrates
    signs o|--o{ exercise_questions : illustrates
    signs o|--o{ question_options : illustrates
```

## Enrollment, revisions and attempts

### Course deletion and cascades — 8 December 2026

Permanent course deletion removes its units, lessons, sign links, exercises,
questions/options, revisions, attempts/responses, unlocks, enrollments, lesson
progress and course-linked XP through existing foreign-key cascades. A course
delete also removes entire Practice rounds referencing any question in that
course, including mixed-course and completed rounds, with their question rows
and submissions. Unrelated rounds and courses remain. Archiving only invalidates
ongoing affected rounds and retains history.

The additive `course_cascade_cleanup` migration repairs archived quiz guards to
use the private archived lesson structure during cascades; independent archived
quiz writes remain blocked. Archived Practice cleanup targets its own schema.
Course-owned archived records are removed by their existing cascades and archive
snapshot cleanup. Shared signs/media, profiles and earned profile achievements
remain intact. Course-owned attempts and their contribution to streaks are deleted.
No table or foreign key is added by the deletion correction.

Daily streaks are calculated directly from `exercise_attempts.started_at`, joined
to the owning enrollment/profile. Count distinct profile-local dates with the
existing today/yesterday grace and missed-day reset rules. An exercise need not
be completed. The INSERT trigger evaluates streak badges immediately; rejected
or rolled-back starts do not count. Reopening an existing attempt retains its
original start date. Lesson/Practice completions and archived records are not
fallback sources. Deleting a course cascades its attempts and recomputes the
streak from the remaining courses. Guest attempts stay isolated.

The `streak_from_exercise_attempts` migration supersedes the earlier ledger design
and drops `learner_streak_activity`. No new entity or relationship is needed in
ER/Chen diagrams. Historical migration files remain for databases that have
already applied them; the final schema contains no streak table.

| Table | Columns |
|---|---|
| enrollments | id, user_id, course_id, enrolled_at |
| exercise_revisions | id, exercise_id, revision, questions, created_at |
| exercise_attempts | id, enrollment_id, exercise_id, revision_id, state, replay, perfect, started_at, completed_at |
| question_responses | id, attempt_id, question_id, selected_option_id, answer_payload, is_correct, model_version, recognition_confidence, submitted_at |
| exercise_unlocks | enrollment_id, exercise_id, unlocked_at |
| lesson_progress | enrollment_id, lesson_id, started_at, completed_at, perfected_at |

Enrollment is unique per learner/course. Revisions are immutable grading snapshots
containing all question keys, option text/media, sequence/pair definitions and XP
values. Authoring updates the relational content and inserts a revision in one
transaction. An existing attempt never switches revisions; submitted question and
option IDs are validated against its pinned snapshot.

One unfinished attempt is allowed per enrollment/exercise. `state` holds the saved
queue, resolved IDs, feedback, occurrence version and idempotent submission events.
Each answer submission also has an immutable response row. Repeated wrong answers
cost another heart and return the question to the queue tail. There is no percentage
pass threshold: every question must eventually be resolved correctly. First-answer
accuracy and perfect attempts remain distinct from eventual completion.

Unlocks have a composite primary key `(enrollment_id, exercise_id)`. They remain
after inserting/reordering content, while archived ancestors still hide the content.
Deleting owned beta content cascades to its dependent active records.

```mermaid
erDiagram
    profiles ||--o{ enrollments : has
    courses ||--o{ enrollments : receives
    exercises ||--o{ exercise_revisions : versions
    enrollments ||--o{ exercise_attempts : records
    exercises ||--o{ exercise_attempts : attempted_in
    exercise_revisions ||--o{ exercise_attempts : pins
    exercise_attempts ||--o{ question_responses : contains
    exercise_questions ||--o{ question_responses : answered_in
    enrollments ||--o{ exercise_unlocks : retains
    exercises ||--o{ exercise_unlocks : unlocks
    enrollments ||--o{ lesson_progress : summarizes
    lessons ||--o{ lesson_progress : tracks
```

## Rewards and recovery practice

| Table | Columns |
|---|---|
| learner_hearts | user_id, hearts, regenerated_at |
| xp_awards | id, enrollment_id, lesson_id, exercise_id, attempt_id, question_id, source, amount, awarded_at |
| achievements | id, code, name, description, metric, threshold, status, icon, is_secret, hint, tier, milestone_group, badge_design |
| profile_achievements | user_id, achievement_id, unlocked_at |
| practice_rounds | id, user_id, created_at, completed_at, invalidated_at, heart_restored |
| practice_round_questions | round_id, question_index, question_id, revision_id |
| practice_submissions | id, round_id, question_index, selected_option_id, is_correct, submitted_at |

The single XP ledger enforces one first-question award per enrollment/question and
one replay award per attempt. Material-only completion is idempotent per enrollment/
lesson. Historical awards retain IDs, amount and timestamp but have no active
lesson/exercise/attempt/question references; the complete original rows remain in
the private archive. New question awards identify the completed attempt and pinned
question. Replay awards use the existing 25% floor rule on the pinned total.

Hearts are shared across attempts, capped at three, regenerating one per 30 minutes.
Recovery practice uses three correct answers from completed lessons without heart
deductions. Its questions pin a revision too. Completion restores one heart up to
the cap, once only. Practice does not issue course XP.

Lessons containing only optional exercises may be completed by acknowledging the
reading material. That acknowledgement awards zero XP when exercises exist, so
optional question rewards cannot duplicate a material reward. A purely reading-
only lesson retains its configured first-completion material reward.

Earned achievements and XP survive archival. The current published-content coverage
shown on course cards is separate from permanent learning history and earned badges.

## Old and transitional tables

The former public learning tables are preserved under `learning_archive_20261202`.
They are not active authoring or grading tables and are inaccessible to browser
roles. This includes the old individual-question `exercises` and answer-level
`exercise_attempts`, `exercise_options`, `lesson_runs`, `lesson_run_questions` and
the intermediate `curriculum_*` tables. The active replacement uses the final
meanings documented above. Old courses are unpublished; active units and lessons
start empty, as the user requested.

All 22 active tables have RLS. Private revisions, grading keys, response writes and
unlock writes are accessed through authenticated, ownership-checked server routes.
Admin routes remain behind the existing administrator guard. Guests receive an
isolated database containing only published content, never registered learner data.

## Aligned sequencing JSON contract (6 December 2026)

The existing `exercise_questions.answer_config` and immutable
`exercise_revisions.questions` JSON retain `type: sequencing`. No table or column
is added. Optional `mode` is `free_order`, `signs_to_letters` or `letters_to_signs`;
absence means legacy free order. `items` is the answer bank with stable distinct
IDs, and `orderedItemIds` is the private answer key. In aligned modes,
`references` holds the fixed positions in display order. Each item/reference has
`id`, `label`, optional `videoPath`, or an `imagePath` with a stable `imageId`.
Private labels are uppercase single letters, bound to published sign media.

Aligned revisions require 2–20 positions and use every answer tile once. Repeated
copies of one letter remain separate tiles and grade interchangeably by private
letter meaning. Legacy free ordering retains exact ID ordering. Public projection
omits the answer key, sorts the bank by opaque ID before client shuffling, and
uses generic captions for sign media so the caption does not supply the answer.
Question responses and attempt/requeue, heart, XP and permanent unlock rules
continue through the existing server grading pipeline.

Forward migration `20261206000000_aligned_sequencing_media` updates the existing
storage reference/readability functions to cover reference-row media and all
pinned revision media. It adds a version function used to prevent publishing with
outdated media protections. Apply it before publishing aligned sequencing. It
does not convert or delete existing content, learner history or storage objects.
