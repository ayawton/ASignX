# Exercise-start streak correction - 9 December 2026

Course cascade correction (8 December 2026): the additive
`course_cascade_cleanup` migration repairs archived quiz deletion guards and
cleans up whole affected Practice rounds before course deletion. Existing
course-owned foreign-key cascades remain unchanged. Earned profile badges,
and shared sign-library records are retained; course-owned attempts and their
streak contribution are removed;
see the authoritative schema's Course deletion and cascades section.

The active target contains **23 application tables**. Streaks are derived from
existing `exercise_attempts.started_at` timestamps through `enrollments.user_id`
and `profiles.timezone`. Count one day per distinct local start date, without
requiring completion. Reopening an attempt keeps its original date. Deleting a
course removes its attempts and their streak contribution. No separate activity
history, archived-completion fallback or new diagram entity is retained.
The `streak_from_exercise_attempts` migration removes the previously introduced
`learner_streak_activity` table. See the authoritative
[Learning-ER-Schema.md](Learning-ER-Schema.md) for badge and guest-isolation rules.

# Sign-library image extension - 3 December 2026

The active target now contains **23 application tables**, including `sign_images`.
See [Learning-ER-Schema.md](Learning-ER-Schema.md) for current fields and relationships
and [Sign-Library-Media.md](../Sign-Library-Media.md) for upload/access behavior.
The 22-table count below describes the preceding relational transition.

# Active learning schema correction — 2 December 2026

The authoritative active learning dictionary and relationships are now in
[Learning-ER-Schema.md](Learning-ER-Schema.md). The relational transition uses 22
application tables. This supersedes the intermediate `curriculum_*` definitions
below for the active system. Those definitions describe the development/archival
history only. Existing learning content is archived privately; no curriculum is
imported into the empty active hierarchy. Accounts, signs, enrollments, hearts,
earned badges and historical XP are preserved.

# ASignX Current Data Dictionary

This dictionary documents the current ASignX application schema: 19 tables, 118 fields and 32 foreign keys. It covers account profiles, learning content, enrollment, lesson activity, practice, hearts, XP and achievements. Supabase manages auth.users separately.

- Prepared 25 November 2026 from server/src/db/schema/app.ts and the checked-in migration and service rules. This is a source-based snapshot; the live Supabase deployment was not inspected.
- PK means primary key, FK means foreign key and UK means single-column unique. Multiple PK fields form one composite key. Composite foreign keys apply to the combination of fields.
- Nullable means the database permits NULL. A dash in Default means no explicit column default. Required values without defaults must be supplied by the caller or a documented trigger. String defaults appear in quotes.
- PostgreSQL varchar lengths are character limits. numeric(6,5) means six total digits and five fractional digits. timestamp with time zone represents an instant, displayed using a chosen timezone.
- All 19 application tables enable row-level security. Public content reads require publication. Owner-scoped reads apply where defined. Tables without a client policy are accessed through the trusted backend; authorization remains necessary there.
- Supabase auth.users is external. Only id (uuid, primary key) is shown in the ERD because it is the application FK target. Auth owns email, verification and credentials; those are not copied into profiles.
- PK, FK, unique indexes and checks below come from Drizzle metadata. Trigger and service rules are described separately. FK updates use NO ACTION. CASCADE deletes dependent rows; RESTRICT prevents deleting a referenced parent.
- Graded camera answers store the detected sign label and confidence in exercise_attempts. ASignLive history stays in browser memory. Achievement eligibility is validated by the database when an award is inserted.

## Table index

- profiles — Application profile and authorization role linked to a Supabase identity.
- signs — Reusable sign vocabulary and demonstration media references.
- courses — Course metadata, publication state and configurable cover graphics.
- lessons — Ordered learning material and configured maximum first-time XP.
- lesson_signs — Ordered association between lessons and reusable signs.
- exercises — Ordered choice, true or false, and camera recognition questions.
- exercise_options — Options and server-only correctness for choice and true or false questions.
- enrollments — A learner membership in a course.
- lesson_progress — Lesson milestones within an enrollment, without a duplicated XP balance.
- exercise_attempts — Immutable graded exercise responses, including optional recognition evidence.
- learner_hearts — One shared heart balance per learner and regeneration baseline.
- lesson_runs — Individual lesson attempts, including reduced-XP replays.
- lesson_run_questions — Question order, allocated XP and submitted attempt for a particular run.
- xp_awards — Append-only XP ledger used to derive learner and course totals.
- practice_rounds — Three-question review rounds using exercises from completed lessons.
- practice_round_questions — Three ordered questions assigned to a practice round.
- practice_submissions — Graded answer submissions for the questions in a practice round.
- model_versions — Model identity, fingerprint and confidence threshold for traceability.
- practice_attempts — Schema support for standalone sign practice results.
- recognition_sessions — Schema support for saved recognition sessions.
- recognition_results — Schema support for ordered predictions within a recognition session.
- achievements — Achievement definitions and threshold metrics.
- profile_achievements — Association recording an achievement unlocked by a learner.

## profiles

Application profile and authorization role linked to a Supabase identity.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK, FK | No | — | Same UUID as auth.users.id; supplied by the Auth profile-creation trigger, with no column default. |
| display_name | varchar(100) | — | No | — | Name displayed in the application. |
| role | varchar(10) | — | No | 'learner' | ASignX authorization role: learner or admin. Separate from Supabase Auth database roles. |
| timezone | varchar(64) | — | No | 'UTC' | Valid IANA time zone used when deriving learning streaks. |
| avatar | varchar(24) | — | No | 'wave' | Preset avatar identifier chosen for the profile header. |
| leaderboard_visible | boolean | - | No | true | Learners are visible by default and may opt out; hidden learners retain private XP and read access. |
| featured_achievements | jsonb | — | No | '[]'::jsonb | Ordered JSON array of up to 3 unlocked achievement UUIDs showcased in the Achievement Hall. |
| created_at | timestamp with time zone | — | No | now() | Profile creation time. |
| updated_at | timestamp with time zone | — | No | now() | Profile modification time; refreshed by the validation trigger on UPDATE. |

### Keys and database constraints

- Primary key: (id).
- FK (id) → auth.users (id); delete CASCADE.
- Check: length(btrim(display_name)) > 0.
- Check: role in ('learner', 'admin').
- Check: avatar in ('wave','love','owl','fox','star','rocket','sprout','compass').
- Check: jsonb_typeof(featured_achievements) = 'array' and jsonb_array_length(featured_achievements) <= 3.

### Trigger and application rules

Confirmed Auth identities receive learner profiles through database triggers. Profile updates validate timezone and refresh updated_at. Users cannot assign their own admin role.

## signs

Reusable sign vocabulary and demonstration media references.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique sign identifier. |
| gloss | varchar(100) | UK | No | — | Unique vocabulary label, such as HELLO or THANK-YOU. |
| meaning | text | — | No | — | Meaning of the sign. |
| category | varchar(60) | — | Yes | — | Simple browsing label, such as Greetings or Numbers; no separate taxonomy is needed. |
| instructions | text | — | Yes | — | Optional guidance for performing the sign. |
| demo_path | text | — | Yes | — | Object path for one curated demonstration video in the learning-media Storage bucket. |
| is_published | boolean | — | No | false | Whether learners may access this sign. |
| created_at | timestamp with time zone | — | No | now() | Sign creation time. |

### Keys and database constraints

- Primary key: (id).
- Unique: (gloss). NULL remains allowed where the field is nullable.
- Check: length(btrim(gloss)) > 0.
- Check: length(btrim(meaning)) > 0.

### Trigger and application rules

Publication and ownership are checked through application services and database rules.

## courses

Admin deletion cascades through this course's lessons, question/option definitions,
enrollments, progress, attempts, runs and XP awards. Accounts, shared signs, storage
videos, other courses and previously earned achievements remain. Referencing
practice questions/submissions are removed; mixed rounds retain other questions
but receive invalidated_at and cannot resume. Empty affected rounds are removed.

Course metadata, publication state and configurable cover graphics.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique course identifier. |
| title | varchar(150) | — | No | — | Course title. |
| description | text | — | Yes | — | Course overview. |
| cover_config | jsonb | — | No | See recipe below | Canonical course graphic configuration. |
| is_published | boolean | — | No | false | Whether the course is available to learners. |
| created_at | timestamp with time zone | — | No | now() | Course creation time. |

### Keys and database constraints

- Primary key: (id).
- Check: length(btrim(title)) > 0.

### Trigger and application rules

The canonical graphic is `cover_config` with exactly these keys:

```json
{"text":"","font":"outfit","weight":"600","size":100,"angle":-18,"density":5,"style":"plain","tone":"sky"}
```

The database CHECK rejects missing/unknown keys, JSON nulls, invalid enums and wrong
types. Text is at most 32 characters; size is an integer from 60–180, angle from
-45–45 and density from 1–5. Weight is a string (400, 600 or 700). Font, style and
tone retain the editor's existing allowed values.

The forward retirement migration removes the eight legacy cover columns and their
sync trigger/function after the JSONB-aware guest snapshot code is deployed.
API responses still project flat cover_* fields from JSONB for existing clients.
The old user_achievements compatibility view is retired; profile_achievements
remains the earned-award table. Existing course IDs, graphics and awards are preserved.
These are the target schema rules; apply the release gates before production cleanup.

Cover options are also validated by the admin API. Draft and archived collections
are application workflows; there is no separate archived status column.

## lessons

Ordered learning material and configured maximum first-time XP.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique lesson identifier. |
| course_id | uuid | FK | No | — | References courses.id. |
| title | varchar(150) | — | No | — | Lesson title. |
| content | text | — | Yes | — | Instructional text; demonstrations are reached through lesson_signs. |
| sort_order | integer | — | No | — | Positive lesson position within its course. |
| xp_reward | integer | — | No | 10 | Configured maximum first-time lesson XP; allocated among questions by the service. |
| is_published | boolean | — | No | false | Whether this lesson is visible within its published course. |

### Keys and database constraints

- Primary key: (id).
- Unique: (course_id, sort_order).
- FK (course_id) → courses (id); delete CASCADE.
- Check: length(btrim(title)) > 0.
- Check: sort_order > 0.
- Check: xp_reward >= 0.

### Trigger and application rules

Publication and ownership are checked through application services and database rules.

## lesson_signs

Ordered association between lessons and reusable signs.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| lesson_id | uuid | PK, FK | No | — | References lessons.id; part of the composite primary key. |
| sign_id | uuid | PK, FK | No | — | References signs.id; part of the composite primary key. |
| sort_order | integer | — | No | — | Positive demonstration order within the lesson. |

### Keys and database constraints

- Primary key: (lesson_id, sign_id).
- Unique: (lesson_id, sort_order).
- FK (lesson_id) → lessons (id); delete CASCADE.
- FK (sign_id) → signs (id); delete RESTRICT.
- Check: sort_order > 0.

### Trigger and application rules

Publication and ownership are checked through application services and database rules.

Supporting indexes: (sign_id).

## exercises

Ordered choice, true or false, and camera recognition questions.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique question/exercise identifier. |
| lesson_id | uuid | FK | No | — | References lessons.id. |
| answer_type | varchar(16) | — | No | 'choice' | choice, boolean or recognition; enforced by a check constraint. |
| prompt | text | — | No | — | Question displayed to the learner. |
| sign_id | uuid | FK | Yes | — | Optional reference to signs.id for a sign-based question. |
| sort_order | integer | — | No | — | Positive exercise position within its lesson. |

### Keys and database constraints

- Primary key: (id).
- Unique: (lesson_id, sort_order).
- FK (lesson_id) → lessons (id); delete CASCADE.
- FK (sign_id) → signs (id); delete RESTRICT.
- Check: answer_type in ('choice','boolean','recognition').
- Check: length(btrim(prompt)) > 0.
- Check: sort_order > 0.

### Trigger and application rules

Answer types are choice, boolean and recognition. Recognition requires a target sign; published choice questions require valid options. Correctness is withheld from learner question responses.

Supporting indexes: (sign_id).

## exercise_options

Options and server-only correctness for choice and true or false questions.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique option identifier. |
| exercise_id | uuid | FK | No | — | References exercises.id. |
| option_text | text | — | No | — | Answer choice text displayed to learners. |
| is_correct | boolean | — | No | false | Marks the correct option; read only by the trusted grading/authoring backend. |
| sort_order | integer | — | No | — | Positive option order within the exercise. |

### Keys and database constraints

- Primary key: (id).
- Unique: (exercise_id, sort_order).
- Unique: (exercise_id, id).
- Unique index: (exercise_id) WHERE is_correct.
- FK (exercise_id) → exercises (id); delete CASCADE.
- Check: length(btrim(option_text)) > 0.
- Check: sort_order > 0.

### Trigger and application rules

The partial unique index permits at most one correct option per exercise. Publication validation supplies the additional completeness rules.

## enrollments

A learner membership in a course.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique enrollment identifier. |
| user_id | uuid | FK | No | — | References profiles.id. |
| course_id | uuid | FK | No | — | References courses.id. |
| enrolled_at | timestamp with time zone | — | No | now() | Enrollment time. |

### Keys and database constraints

- Primary key: (id).
- Unique: (user_id, course_id).
- FK (user_id) → profiles (id); delete CASCADE.
- FK (course_id) → courses (id); delete CASCADE.

### Trigger and application rules

The database prevents changing an existing enrollment owner or course.

Supporting indexes: (course_id).

## lesson_progress

Lesson milestones within an enrollment, without a duplicated XP balance.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| enrollment_id | uuid | PK, FK | No | — | Enrollment identifying the learner and course. |
| lesson_id | uuid | PK, FK | No | — | References lessons.id; part of the composite primary key. |
| perfected_at | timestamp with time zone | — | Yes | — | First time all lesson questions have been answered correctly. |
| started_at | timestamp with time zone | — | No | now() | Time the learner started the lesson. |
| completed_at | timestamp with time zone | — | Yes | — | Validated completion time; NULL means in progress. |

### Keys and database constraints

- Primary key: (enrollment_id, lesson_id).
- FK (enrollment_id) → enrollments (id); delete CASCADE.
- FK (lesson_id) → lessons (id); delete CASCADE.
- Check: completed_at is null or completed_at >= started_at.

### Trigger and application rules

Progress validation keeps lessons within the enrolled course. started_at and completion milestones are persisted; XP is summed from xp_awards.

Supporting indexes: (lesson_id).

## exercise_attempts

Immutable graded exercise responses, including optional recognition evidence.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique attempt identifier; reuse this ID for a retried submission. |
| enrollment_id | uuid | FK | No | — | Enrollment identifying the learner and course. |
| exercise_id | uuid | FK | No | — | References exercises.id. |
| response_text | text | — | Yes | — | Recognized response label or other stored response evidence. |
| model_version | varchar(50) | - | Yes | - | Model version copied from the legacy reference on existing attempts. |
| recognition_confidence | numeric(6, 5) | — | Yes | — | Optional camera recognition score. |
| selected_option_id | uuid | FK | Yes | — | Required for choice/boolean, NULL for recognition; option must belong to exercise. |
| is_correct | boolean | — | No | — | Database-trigger grading result, derived from the stored option or trusted model evidence on insert. |
| attempted_at | timestamp with time zone | — | No | now() | Submission time. |

### Keys and database constraints

- Primary key: (id).
- FK (enrollment_id) → enrollments (id); delete CASCADE.
- FK (exercise_id) → exercises (id); delete CASCADE.
- FK (exercise_id, selected_option_id) → exercise_options (exercise_id, id); delete CASCADE.

### Trigger and application rules

The composite option FK ensures an option belongs to its exercise. Database grading and trusted recognition submission validate responses. Attempts cannot be updated.

Supporting indexes: (enrollment_id); (exercise_id, selected_option_id).

## learner_hearts

One shared heart balance per learner and regeneration baseline.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| user_id | uuid | PK, FK | No | — | Profile owning this record. |
| hearts | integer | — | No | 3 | Shared available hearts from zero through three. |
| regenerated_at | timestamp with time zone | — | No | now() | Baseline used to calculate timed heart regeneration. |

### Keys and database constraints

- Primary key: (user_id).
- FK (user_id) → profiles (id); delete CASCADE.
- Check: hearts between 0 and 3.

### Trigger and application rules

The service restores one heart every 30 minutes, capped at three. Camera mismatches do not spend hearts. These timing and grading policies are service rules.

## lesson_runs

Individual lesson attempts, including reduced-XP replays.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique record identifier. |
| enrollment_id | uuid | FK | No | — | Enrollment identifying the learner and course. |
| lesson_id | uuid | FK | No | — | Lesson associated with this record. |
| replay | boolean | — | No | false | Whether this run began as a replay of a perfected lesson. |
| started_at | timestamp with time zone | — | No | now() | Time this activity started. |
| completed_at | timestamp with time zone | — | Yes | — | Completion time; NULL while incomplete. |
| perfect | boolean | — | No | false | Whether all questions in this run were correct. |

### Keys and database constraints

- Primary key: (id).
- Unique index: (enrollment_id, lesson_id) WHERE completed_at is null.
- FK (enrollment_id) → enrollments (id); delete CASCADE.
- FK (lesson_id) → lessons (id); delete CASCADE.

### Trigger and application rules

A partial unique index permits one incomplete run per enrollment and lesson. Database validation checks course membership.

## lesson_run_questions

Question order, allocated XP and submitted attempt for a particular run.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| run_id | uuid | PK, FK | No | — | Lesson run associated with this record. |
| exercise_id | uuid | PK, FK | No | — | Exercise associated with this record. |
| xp_value | integer | — | No | — | Question XP allocation snapshotted for this run. |
| sort_order | integer | — | No | — | Snapshotted question position within this run. |
| attempt_id | uuid | FK | Yes | — | Graded attempt attached after this run question is answered. |

### Keys and database constraints

- Primary key: (run_id, exercise_id).
- Unique: (run_id, sort_order).
- FK (run_id) → lesson_runs (id); delete CASCADE.
- FK (exercise_id) → exercises (id); delete CASCADE.
- FK (attempt_id) → exercise_attempts (id); delete CASCADE.
- Check: xp_value>=0.

### Trigger and application rules

The composite key identifies a question within a run. Database validation checks that the exercise and attached attempt match the run enrollment and lesson.

## xp_awards

Append-only XP ledger used to derive learner and course totals.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique record identifier. |
| enrollment_id | uuid | FK | No | — | Enrollment identifying the learner and course. |
| lesson_id | uuid | FK | No | — | Lesson associated with this record. |
| run_id | uuid | FK | Yes | — | Lesson run associated with this record. |
| exercise_id | uuid | FK | Yes | — | Exercise associated with this record. |
| source | varchar(20) | — | No | — | XP origin such as first_question, replay, material or migrated history. |
| amount | integer | — | No | — | Nonnegative XP amount granted by this ledger entry. |
| awarded_at | timestamp with time zone | — | No | now() | Time the XP ledger entry was recorded. |

### Keys and database constraints

- Primary key: (id).
- Unique index: (enrollment_id, exercise_id) WHERE source in ('claim','first_question').
- Unique index: (run_id) WHERE source in ('run_import','replay','material').
- FK (enrollment_id) → enrollments (id); delete CASCADE.
- FK (lesson_id) → lessons (id); delete CASCADE.
- FK (run_id) → lesson_runs (id); delete CASCADE.
- FK (exercise_id) → exercises (id); delete CASCADE.
- Check: amount>=0.
- Check: source in ('legacy','claim','run_import','first_question','replay','material').

### Trigger and application rules

Database validation checks enrollment, lesson, run and exercise consistency. Updates are rejected. First-time question claims are unique; replay and material totals are unique per run.

Supporting indexes: (enrollment_id); (run_id).

## practice_rounds

Three-question review rounds using exercises from completed lessons.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique record identifier. |
| user_id | uuid | FK | No | — | Profile owning this record. |
| invalidated_at | timestamp with time zone | — | Yes | — | Course deletion invalidated this round; it cannot resume. |
| completed_at | timestamp with time zone | — | Yes | — | Completion time; NULL while incomplete. |
| created_at | timestamp with time zone | — | No | now() | Record creation time. |
| heart_restored | boolean | - | No | false | Whether completing the round restored a heart. |

### Keys and database constraints

- Primary key: (id).
- Unique index: (user_id) WHERE completed_at is null.
- FK (user_id) → profiles (id); delete CASCADE.

### Trigger and application rules

Only one incomplete round is allowed per learner. Three correct answers complete the round. Completing a round restores one heart when the learner has fewer than three. Practice awards no XP.

## practice_round_questions

Three ordered questions assigned to a practice round.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| round_id | uuid | PK, FK | No | — | Practice round containing this record. |
| question_index | integer | PK | No | — | Zero-based position in a three-question practice round. |
| exercise_id | uuid | FK | No | — | Exercise associated with this record. |

### Keys and database constraints

- Primary key: (round_id, question_index).
- FK (round_id) → practice_rounds (id); delete CASCADE.
- FK (exercise_id) → exercises (id); delete CASCADE.
- Check: question_index between 0 and 2.

### Trigger and application rules

Positions are 0, 1 and 2. The application chooses multiple-choice or true-or-false exercises from completed, published lessons.

## practice_submissions

Graded answer submissions for the questions in a practice round.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | — | Unique record identifier. |
| round_id | uuid | FK | No | — | Practice round containing this record. |
| question_index | integer | FK | No | — | Zero-based position in a three-question practice round. |
| selected_option_id | uuid | FK | No | — | Selected answer option. |
| is_correct | boolean | — | No | — | Graded correctness of the submitted response. |
| submitted_at | timestamp with time zone | — | No | now() | Time this practice answer was recorded. |

### Keys and database constraints

- Primary key: (id).
- Unique index: (round_id, question_index) WHERE is_correct.
- FK (selected_option_id) → exercise_options (id); delete CASCADE.
- FK (round_id, question_index) → practice_round_questions (round_id, question_index); delete CASCADE.

### Trigger and application rules

Database grading verifies the selected option against the assigned question. The composite FK identifies that question. At most one correct submission is stored per round question; updates are rejected.

## achievements

Admin deletion cascades to earned profile_achievements rows and removes the UUID
from profiles.featured_achievements, preserving other featured selections. Catalog
deletion uses the same advisory lock as automatic awarding.

Achievement definitions and threshold metrics.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| id | uuid | PK | No | gen_random_uuid() | Unique achievement identifier. |
| code | varchar(50) | UK | No | — | Unique stable badge code, such as FIRST_LESSON. |
| name | varchar(100) | — | No | — | Badge name displayed to learners. |
| description | text | — | No | — | Description of how to earn the badge. |
| metric | varchar(25) | — | No | — | One of completed_lessons, successful_practices, total_xp, streak_days, perfect_lessons, or completed_courses. |
| threshold | integer | — | No | — | Positive target value for the selected metric. |
| status | varchar(10) | - | No | published | Draft, published, or retired. |
| icon | varchar(10) | - | No | trophy | Lesson, practice, xp, streak, or trophy icon key. |
| is_secret | boolean | - | No | false | Hide the badge identity and requirement until earned. |
| hint | varchar(250) | - | No | empty | Optional teaser for a locked secret badge. |
| tier | varchar(20) | - | No | starter | Difficulty tier: starter, growing, steady, advanced, expert, veteran, elite, mastery, legend, or grandmaster; determines SVG silhouette and high-tier finish. |
| milestone_group | varchar(80) | - | Yes | NULL | Optional milestone series label; NULL means standalone. |
| badge_design | jsonb | - | Yes | NULL | Validated version-1 SVG recipe; NULL retains legacy artwork. |

### Keys and database constraints

- Primary key: (id).
- Unique: (code). NULL remains allowed where the field is nullable.
- Check: length(btrim(code)) > 0.
- Check: length(btrim(name)) > 0.
- Check: length(btrim(description)) > 0.
- Check: metric in ('completed_lessons', 'successful_practices', 'total_xp', 'streak_days', 'perfect_lessons', 'completed_courses').
- Check: threshold > 0.

### Trigger and application rules

Published badges are awarded automatically for verified lesson completions, successful Practice rounds, XP, and learning streaks. Publication also checks existing progress. The metric and threshold become immutable once an award exists. Retired badges remain visible to their recipients. Guest awards are stored in the temporary guest database and are cleared when the session ends.

## profile_achievements

Association recording an achievement unlocked by a learner.

| Field | PostgreSQL type | Key | Nullable | Default | Description |
|---|---|---|---|---|---|
| user_id | uuid | PK, FK | No | — | References profiles.id; part of the composite primary key. |
| achievement_id | uuid | PK, FK | No | — | References achievements.id; part of the composite primary key. |
| unlocked_at | timestamp with time zone | — | No | now() | Time the backend confirmed eligibility and awarded the badge. |

### Keys and database constraints

- Primary key: (user_id, achievement_id).
- FK (user_id) → profiles (id); delete CASCADE.
- FK (achievement_id) → achievements (id); delete CASCADE.

### Trigger and application rules

Database eligibility validation checks achievement thresholds. Awards are immutable and issued automatically from verified activity. Cosmetic badge edits do not remove earned awards.

Supporting indexes: (achievement_id).

## Normalization and XP notes

XP is derived from xp_awards, not stored as a profile balance or duplicated in lesson_progress and lesson_runs. lesson_question_rewards was merged into the ledger. Practice questions and submissions are relational children. The successful-answer count is calculated from the submissions.

The service currently allocates lesson XP by answer type with weights of choice 30%, boolean 20% and recognition 50%, renormalized when a type is absent. Unclaimed first-time question XP can be recovered on a retry. Replays after perfection award reduced XP based on correct answers. Hearts are shared across lessons and regenerate one every 30 minutes, up to three. These are service policies, not column defaults.

Related artifacts: [ERD PNG](ER-Schema.png), [ERD SVG](ER-Schema.svg), [editable ERD](Normalized-ERD.uml.txt).
## Visual exercise schema extension — 27 November 2026

### Choice order correction - 29 November 2026

Migration `20261129123920_choice_order_correction` removes `lessons.exercise_order`
and its check constraint, superseding the earlier exercise-order extension.
Exercises follow authoring positions for new attempts. Existing active attempts
retain `lesson_run_questions.sort_order` and their XP assignments. Choice order
is derived from the attempt ID and choice IDs and returned as `option_ids` in
run responses. It requires no extra table or column. True/false stays ordered;
multiple-choice text/video answers use the stable permutation. Correctness is
always checked against the stored choice ID, never its displayed position.

| Table / column | Type | Purpose |
| --- | --- | --- |
| exercises.target_word | varchar(20), nullable | Required uppercase target for fingerspelling only; excludes J/Z and spaces |
| exercises.answer_type | varchar(16) | choice, boolean, recognition, fingerspelling, watch_choice, video_choice |
| exercises.sign_id | uuid, nullable FK signs.id | Single-sign recognition target or optional question video for choice/boolean questions; legacy watch-choice prompt video |
| exercise_options.sign_id | uuid, nullable FK signs.id | Sign-library video for an individual multiple-choice answer; null for a text answer; also used by legacy video-choice answers |

Existing attempts, runs, XP and guest storage are reused. See
[Visual-And-Fingerspelling-Exercises.md](Visual-And-Fingerspelling-Exercises.md) for
grading, publication and deployment details.


## Leaderboard integration — 1 December 2026

Current schema source: server/src/db/schema/app.ts and forward migration
20261201102126_leaderboard_single_ledger. Counts above reflect its snapshot.
This supersedes the initial separate ranking-ledger design.

Weekly rankings aggregate xp_awards.amount through enrollments.user_id using the
original awarded_at timestamps. The xp_awards_period_idx index covers
(awarded_at, enrollment_id). No duplicated XP balance or ranking ledger remains.
The forward migration removes leaderboard_xp_awards and its copying function and
trigger. Historical migrations are retained and are not rewritten.

Archiving real content preserves its enrollment, awards, and leaderboard XP.
Permanent deletion during beta testing cascades through course activity and XP,
which removes its contribution from both profile totals and weekly rankings.
Accounts, unrelated courses and their awards retain existing behavior.

profiles.leaderboard_visible defaults to true. The migration sets existing
registered learner profiles visible once; they may hide themselves afterward.
Admins and anonymous/guest identities remain excluded irrespective of the flag.

Weekly boundaries are Monday 00:00 Asia/Manila, start inclusive/end exclusive.
Ranked learners must have positive weekly XP and be visible. Hidden learners can
still read the rankings and see private weekly XP without a rank. Public rows
project display name, avatar, earned non-secret featured badge art, rank and XP;
email and profile identifiers are omitted. Existing owner-scoped RLS is unchanged.
Guest requests return only a preview marker without touching persistent rankings.
Bundled older guest templates are upgraded locally to the single-ledger schema.

## Curriculum transition structures (1 December 2026, pending cutover)

Migration `20261201151330_bent_praxagora` introduces empty, server-only shadow
structures. Legacy exercises, attempts, progress and XP remain authoritative during
transition; these tables do not replace those records yet.

| Table | Fields and constraints | Purpose |
|---|---|---|
| units | UUID id; course_id cascade FK; nonblank title; positive position unique per course; published default false | Stable ordered unit identity |
| curriculum_sessions | UUID id; lesson_id and unit_id cascade FKs; nonblank title; positive position unique per lesson; required default true; published default false | Multi-question session definition, distinct from legacy exercise question IDs |
| curriculum_revisions | UUID id; session_id cascade FK; positive revision unique per session; questions JSONB array of 1–200 snapshots; created_at | Immutable private delivery snapshot, including grading keys; UPDATE rejected |
| curriculum_runs | UUID id; enrollment_id, session_id, revision_id cascade FKs; state JSONB object; started_at; nullable completed_at | Durable correction queue, responses and feedback; one unfinished run per enrollment/session |

All four tables enable RLS without browser policies and revoke anon/authenticated
grants. Runtime service access must perform explicit ownership checks. Triggers
reject session lesson/unit course mismatches and run enrollment/session/revision
mismatches. Snapshot JSON does not replace relational editable question definitions.
Run state stores queue/resolved IDs, queue version, committed response events and
pending feedback. XP is never stored as a second balance or awarded by this seam.
Deleting owned course/account records cascades shadow dependencies; revision updates
are prohibited while beta parent deletion remains possible.

### Curriculum reward references

Migration `20261201152526_red_living_tribunal` extends the existing `xp_awards`
ledger with nullable `curriculum_run_id` (cascade FK to curriculum_runs) and
`question_identity` (stable snapshot question ID). Sources `curriculum_first` and
`curriculum_replay` distinguish the new workflow. Unique partial indexes enforce
one first claim per enrollment/question and one replay total per curriculum run.
Legacy columns, amounts, IDs and timestamps are preserved. A trigger rejects
cross-owner/session/lesson references, unfinished run awards, nonexistent question
identities and mixed legacy/curriculum references.

On completion, the private pinned `xpValue` schedule supplies first claims;
existing legacy claim/first_question records suppress equivalent first awards.
Replay awards floor 25 percent of the exercise total. Missing schedule values
default to zero; new starts reject negative or noninteger schedules. Rewards and
final state commit in the same native transaction. This policy remains behind the
curriculum write rollout flag until migration and reward review/cutover are complete.

### Durable exercise unlocks

Migration `20261201153513_magenta_photon` adds server-only `curriculum_unlocks`:
composite PK `(enrollment_id, session_id)`, cascade FKs to enrollments/sessions,
and `unlocked_at` timestamptz default now. RLS and revoked browser grants protect
trusted progression writes; an ancestry trigger rejects cross-course unlocks.
Required published predecessor sessions within a lesson must be complete before
a new session unlocks. Existing unlocks survive sibling reorder/insertion; current
publication is still checked independently. Completion grants newly eligible sibling
unlocks in the same transaction. Lesson/unit/course progression is not yet integrated.

### Explicit lesson/unit ownership (2 December 2026)

Migration `20261202081509_familiar_william_stryker` adds `curriculum_lessons`:
`lesson_id` UUID PK/cascade FK, `unit_id` UUID cascade FK, and positive integer
`position` unique within its unit. RLS and revoked browser grants make it server-only.
Triggers enforce same-course ancestry and consistency with session parentage;
used lesson parent mappings cannot move. Existing session mappings are backfilled
only when unambiguous; new sessions populate their mapping automatically. The
staging backfill also maps material-only lessons, preserving their original IDs,
progress, material runs and XP history. No fictitious empty exercise is created.

### Curriculum sign images

Migration `20261202092135_reflective_vengeance` adds private `curriculum_images`:
UUID id, restricted sign FK, unique validated image path, nonblank label (150 max)
and published flag. It creates a private `learning-images` bucket when Supabase
storage is available, capped at 5 MB and PNG/JPEG/WebP. Admins may insert objects;
published image/sign metadata controls signed reads through a narrowly scoped
security-definer predicate. Learner question snapshots retain image IDs/paths for
publication validation, while learner projections omit answer keys. Managed storage
objects remain outside application dumps' file-byte recovery scope.
