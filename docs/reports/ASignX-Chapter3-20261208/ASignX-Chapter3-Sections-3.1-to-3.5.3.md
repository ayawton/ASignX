# ASignX System Design Documentation

Sections 3.1 to 3.5.3 | Source snapshot 8 December 2026

This report describes the current checked-in implementation of ASignX. It covers system architecture, object-oriented analysis, behavior, and the active database. It is based on source inspection and schema metadata, not a fresh audit of the hosted deployment. Section 3.6 and all interface and user experience subsections are intentionally excluded. No production database writes, deployments or account actions were performed.

## 3.1 System Architecture

ASignX uses a React and Vite browser client, a Node.js and Express TypeScript API, a private Python and FastAPI recognition service, and Supabase-managed PostgreSQL, authentication and media storage. The configured deployment topology places the frontend on Vercel and the API in a Railway Docker service. The Python service is reached privately through the API, rather than being exposed directly to browsers. Runtime database access uses native postgres.js tagged SQL. Drizzle defines the schema and manages migrations; it is not the runtime database adapter.

ASignLive and ASignLearn have different camera processing paths. ASignLive processes camera frames locally with MediaPipe and ONNX Runtime. It sends derived text candidates for backend word and sentence suggestions; its live camera frames remain on the device. ASignLearn camera and fingerspelling questions send bounded JPEG frames through authenticated server endpoints to the private recognition service, which supplies observations for short-lived trusted grading evidence. The server validates evidence against the user, attempt, question and occurrence version. Browser speech output is optional. These paths must not be collapsed into a diagram claiming either that all camera frames leave the browser or that all grading is local.

Supabase Auth manages registered-account identity, credentials and email verification. The profiles table supplies application roles and preferences. The API verifies the administrator role and learner ownership before protected operations. PostgreSQL row-level security provides another boundary. Private revisions and correctness keys remain server-side. Guests receive an opaque temporary bearer session and isolated PGlite learner records based on published catalog content; they do not receive registered-user records. Guest progress is temporary and is not a second production curriculum.

Reusable sign assets use the sign-videos and sign-images storage buckets. Videos are referenced by signs.demo_path; ordered image stages use sign_images. The browser obtains authorized signed media URLs. Node preview jobs use FFmpeg for video frame extraction and Sharp for image processing, caching low-quality encoded previews in signs.media_previews. Full binaries remain in Storage. Media referenced by immutable exercise revisions is protected from premature removal.

## 3.2 System Architecture Diagram

![3.2 System Architecture Diagram](diagrams/3-2-system-architecture.svg)

*3.2 System Architecture Diagram. Editable source: diagrams/3-2-system-architecture.mmd.*

The browser has separate identity, API and signed-media channels. Express selects the registered PostgreSQL connection or isolated guest database context. Recognition and media preview processing have distinct responsibilities. Local development uses the Vite API proxy, while production uses the configured frontend/API routing. The figure describes components and communication, not physical server counts or an assertion that every local change is already deployed.

## 3.3 Object-Oriented Analysis and Design

The main actors are the administrator, registered learner and guest learner. Administrators manage reusable signs and media, author or import course content, review publication and manage achievement definitions. Learners enroll, read material, complete exercises, practise and view earned progress. Guests use the supported learning workspace within temporary isolated sessions. Administrator and learner are authorization roles, not duplicated identity tables; guest is a session context.

The domain is analyzed around Profile, Course, Unit, Lesson, Exercise, Question, Option, Sign, Enrollment, ExerciseRevision, ExerciseAttempt, QuestionResponse, XpAward and Achievement. Composition follows course to unit to lesson to exercise to question, with choice options where applicable. Lesson/sign and profile/achievement associations express many-to-many relationships. An enrollment binds a learner to a course. Immutable revisions separate editable authoring content from the exact grading state used by existing attempts.

The implementation uses several programming styles. React components and hooks are functions; Express authoring, grading and attempt modules also primarily expose functions. Python recognition contains actual classes. The domain class diagrams therefore express logical object relationships and responsibilities; they do not claim that every domain object is implemented as a JavaScript class. The Python diagram uses actual class and method names. Modules encapsulate publication, validation, grading, camera evidence, progression, hearts, awards, guest isolation and media processing.

### 3.3.1 Use Case Diagram

The system boundary contains the user goals supported by ASignX. Visitor, registered learner, guest learner and administrator are primary human actors. Supabase Auth is a supporting external service for account creation, sign-in and account recovery; it does not grant the administrator role through public registration. Association lines show participation, not workflow order.


![3.3.1 Use Case Diagram A Public and Learning Access](diagrams/3-3-1a-user-use-cases.svg)

*3.3.1 Use Case Diagram A Public and Learning Access. Editable source: diagrams/3-3-1a-user-use-cases.mmd.*


![3.3.1 Use Case Diagram B Administration](diagrams/3-3-1b-admin-use-cases.svg)

*3.3.1 Use Case Diagram B Administration. Editable source: diagrams/3-3-1b-admin-use-cases.mmd.*

Guest learning uses temporary isolated enrollment, attempt, progress and reward records. Registered learners retain account progress and can participate in the weekly leaderboard subject to their visibility preference. Guests receive the guest leaderboard explanation rather than registered-user standings. Completing an exercise covers the configured multiple-choice, matching, sequencing or camera interaction; recovery practice and media management are distinct goals. Full frames are sent only for graded camera recognition, as explained in Section 3.1. Administrative content deletion is explicitly a beta/testing facility; archive/unpublish remains the normal lifecycle. The editable PlantUML sources reproduce standard UML actor/use-case notation; Mermaid alternatives are supplied as editable flowchart approximations.

## 3.4.1 Class Diagram

![3.4.1 Class Diagram A Content Domain](diagrams/3-4-1a-domain-classes.svg)

*3.4.1 Class Diagram A Content Domain. Editable source: diagrams/3-4-1a-domain-classes.mmd.*


![3.4.1 Class Diagram B Attempt Domain](diagrams/3-4-1b-attempt-classes.svg)

*3.4.1 Class Diagram B Attempt Domain. Editable source: diagrams/3-4-1b-attempt-classes.mmd.*


![3.4.1 Class Diagram C Python Recognition](diagrams/3-4-1c-python-classes.svg)

*3.4.1 Class Diagram C Python Recognition. Editable source: diagrams/3-4-1c-python-classes.mmd.*

The content diagram shows the primary learning composition and reusable sign relationship. The attempt diagram separates logical records, the actual CurriculumAttempt TypeScript interface and functional runtime modules. The recognition diagram corresponds to Registry and Session in service.py and Recognition, Models and Stabilizer in engine.py. The ERD defines the exact physical keys and optionality; the class diagrams are not a substitute for those database constraints.

## 3.4.2 Activity Diagram

![3.4.2 Activity Diagram A Exercise Attempt](diagrams/3-4-2a-learning-activity.svg)

*3.4.2 Activity Diagram A Exercise Attempt. Editable source: diagrams/3-4-2a-learning-activity.mmd.*

The current runtime retrieves an existing unfinished attempt and its persisted queue. Leaving or refreshing does not delete that state. At zero hearts, new submissions are blocked until regeneration or recovery practice provides hearts. This implemented behavior differs from earlier conversational descriptions of no resume; the activity diagram follows the present runtime. Wrong answers return to the queue tail and can deduct another heart when answered incorrectly again. Completion requires every question to be resolved correctly, while first-answer accuracy and perfect completion remain separate measurements.

Server grading checks ownership, the pinned question, occurrence version, payload and trusted camera evidence when required. A repeated submission ID with the same canonical payload is handled idempotently. A conflicting or stale submission is rejected rather than issuing another award or charging another heart. Attempt state, response writes and completion rewards are coordinated inside the database transaction. A completed replay uses the existing floor of 25 percent of the pinned XP total.


![3.4.2 Activity Diagram B Publication](diagrams/3-4-2b-publication-activity.svg)

*3.4.2 Activity Diagram B Publication. Editable source: diagrams/3-4-2b-publication-activity.mmd.*

Text imports create draft content. Publication validates question structure, ancestor availability, recognition targets, published sign media and XP budgets. Bulk publication revalidates the reviewed content and publishes it atomically. Existing attempts retain their original immutable revision after later edits. Normal lifecycle controls archive or unpublish content; explicit development deletion physically cascades through dependent active records. Deleting a course does not mean deleting globally independent achievement definitions.


![3.4.2 Activity Diagram C Live Recognition](diagrams/3-4-2c-live-activity.svg)

*3.4.2 Activity Diagram C Live Recognition. Editable source: diagrams/3-4-2c-live-activity.mmd.*

ASignLive collects camera input with permission, infers and stabilizes signs locally, and composes accepted labels into text. Text suggestion requests go to the API and Python service. Suggestions may be uncertain and need user review. The model vocabulary is bounded by the shipped models and capability validation; the diagram does not imply unrestricted ASL interpretation. Live history is transient browser state, not an XP ledger or stored transcript table.

## 3.5 Database Design

The active public application schema contains **23 tables, 148 columns and 37 foreign-key constraints**. Every active application table enables RLS. Supabase auth.users and Storage internals are managed external structures and are excluded from this count. The private learning_archive_20261202 schema preserves development history and is not part of the active authoring hierarchy. Historical app.ts and curriculum.ts definitions are not active schema exports and must not be added to the current ERD.

Relational tables store stable identities, ownership, ordering, enrollment, progress and rewards. JSONB is used deliberately for cover appearance, interaction configuration, immutable question snapshots, attempt state, media previews and badge design. Most standalone IDs are UUIDs; question and choice identities are text keys. Matching and sequencing structures remain inside question configuration and revision snapshots. Sequencing modes free_order, signs_to_letters and letters_to_signs reuse the existing tables. Each aligned tile has a distinct ID, and repeated copies of the same letter grade interchangeably by private meaning.

Unique constraints and partial indexes prevent duplicate enrollment, concurrent unfinished attempts for an enrollment/exercise, repeated first-question XP, repeated replay or material rewards and multiple active recovery rounds. Hearts are shared across exercises, cap at three and regenerate one per 30 minutes. Recovery practice uses three revision-pinned question positions, restores one heart once per completed round and does not award course XP. xp_awards is the single authoritative XP ledger; there is no separate leaderboard_xp table.

## 3.5.1 Entity Relationship Diagram

The complete physical ERD is divided into four sheets for readability. Grey reference entities repeat tables from other sheets and do not increase the active table count. Each application table belongs to one sheet as a child/owning entity; every physical foreign-key constraint appears on the sheet owning the child table. The SVG cards show key fields, while the editable Mermaid ER sources include every column. A parent end is 1 or 0..1 according to FK nullability; the crow-foot end represents zero or more children. Composite foreign keys are one combined relationship, not unrelated individual arrows. For an entity's unique key, the additional uniqueness restrictions in the schema inventory take precedence over the generic collection end.


![3.5.1 ERD A Content and Sign Media](diagrams/3-5-1a-content-erd.svg)

*3.5.1 ERD A Content and Sign Media. Editable source: diagrams/3-5-1a-content-erd.mmd.*


![3.5.1 ERD B Enrollment and Attempts](diagrams/3-5-1b-attempts-erd.svg)

*3.5.1 ERD B Enrollment and Attempts. Editable source: diagrams/3-5-1b-attempts-erd.mmd.*


![3.5.1 ERD C Profiles and Rewards](diagrams/3-5-1c-rewards-erd.svg)

*3.5.1 ERD C Profiles and Rewards. Editable source: diagrams/3-5-1c-rewards-erd.mmd.*


![3.5.1 ERD D Recovery Practice](diagrams/3-5-1d-practice-erd.svg)

*3.5.1 ERD D Recovery Practice. Editable source: diagrams/3-5-1d-practice-erd.mmd.*

### Chen notation

The same schema is provided in Chen notation in four relationship sheets, followed by a complete attribute appendix. Rectangles are entities, diamonds are named FK-based relationships, and ovals show key attributes. Underlined key attributes jointly form composite primary keys. Numeric min-max labels express participation; double child connectors mean the FK is mandatory. The diagrams retain junction tables as explicit entities so they map directly to the implemented schema. Each physical FK appears exactly once, on its child entity's domain sheet. Repeated rectangles refer to the same entity. No FK is invented for question_responses.selected_option_id.


![3.5.1 Chen ERD A: Content and Sign Media](diagrams/3-5-1-chen-a.svg)

*3.5.1 Chen ERD A: Content and Sign Media. Editable source: diagrams/3-5-1-chen-a.dot.*



![3.5.1 Chen ERD B: Enrollment and Attempts](diagrams/3-5-1-chen-b.svg)

*3.5.1 Chen ERD B: Enrollment and Attempts. Editable source: diagrams/3-5-1-chen-b.dot.*



![3.5.1 Chen ERD C: Profiles and Rewards](diagrams/3-5-1-chen-c.svg)

*3.5.1 Chen ERD C: Profiles and Rewards. Editable source: diagrams/3-5-1-chen-c.dot.*



![3.5.1 Chen ERD D: Recovery Practice](diagrams/3-5-1-chen-d.svg)

*3.5.1 Chen ERD D: Recovery Practice. Editable source: diagrams/3-5-1-chen-d.dot.*


All 148 stored attributes are shown as ovals in the standalone Chen-Attribute-Appendix.html and its 23 entity SVG sheets. The four relationship sheets show primary keys for readability. JSON and array columns remain single stored attributes; this is a schema-oriented Chen representation rather than a conceptual redesign. Double ovals and weak-entity notation are not inferred merely from column types or foreign keys. The data dictionary remains authoritative for checks, partial uniqueness and types. Editable relationship source is supplied as Graphviz DOT and JSON; Chen attribute sheets are editable SVG.

## 3.5.2 Database Schema

The following inventory names the active tables and primary keys. The supplied 3-5-2-reference-schema.sql expands the full structural definitions, constraints and indexes. It is documentation, not a replacement deployment migration: operational triggers, functions, RLS policies, grants and Storage policies remain owned by the original migration files. Do not execute the reference listing against the working database.

| Table | Primary key | Purpose |
|---|---|---|
| achievements | id | Configurable achievement definitions. |
| courses | id | Course metadata and cover configuration. |
| enrollments | id | Unique learner/course membership. |
| exercise_attempts | id | Revision-pinned attempts with persisted queue state. |
| exercise_questions | id | Stable question identities and private interaction configuration. |
| exercise_revisions | id | Immutable private grading snapshots. |
| exercise_unlocks | enrollment_id, exercise_id | Permanent exercise access within an enrollment. |
| exercises | id | Multi-question lesson exercise sessions. |
| learner_hearts | user_id | Shared learner heart balance and regeneration baseline. |
| lesson_progress | enrollment_id, lesson_id | Enrollment-specific lesson milestones. |
| lesson_signs | lesson_id, sign_id | Ordered many-to-many lesson/sign association. |
| lessons | id | Ordered lesson material and XP budget. |
| practice_round_questions | round_id, question_index | Three revision-pinned recovery question positions. |
| practice_rounds | id | Heart-recovery practice sessions. |
| practice_submissions | id | Answers submitted for a recovery position. |
| profile_achievements | user_id, achievement_id | Earned achievements belonging to profiles. |
| profiles | id | Application profile and authorization role linked to managed Auth. |
| question_options | id | Stable choice identities and private correctness. |
| question_responses | id | Individual idempotent answer submissions. |
| sign_images | id | Ordered image guides for a sign. |
| signs | id | Reusable ASL vocabulary and demonstration metadata. |
| units | id | Ordered course units. |
| xp_awards | id | Authoritative ledger of historical, question, replay and material XP. |

### Physical foreign-key inventory

| Child table and columns | Referenced table and columns | On delete |
|---|---|---|
| enrollments(user_id) | public.profiles(id) | CASCADE |
| enrollments(course_id) | public.courses(id) | CASCADE |
| exercise_attempts(enrollment_id) | public.enrollments(id) | CASCADE |
| exercise_attempts(exercise_id) | public.exercises(id) | CASCADE |
| exercise_attempts(revision_id) | public.exercise_revisions(id) | CASCADE |
| exercise_questions(exercise_id) | public.exercises(id) | CASCADE |
| exercise_questions(sign_id) | public.signs(id) | RESTRICT |
| exercise_revisions(exercise_id) | public.exercises(id) | CASCADE |
| exercise_unlocks(enrollment_id) | public.enrollments(id) | CASCADE |
| exercise_unlocks(exercise_id) | public.exercises(id) | CASCADE |
| exercises(lesson_id) | public.lessons(id) | CASCADE |
| learner_hearts(user_id) | public.profiles(id) | CASCADE |
| lesson_progress(enrollment_id) | public.enrollments(id) | CASCADE |
| lesson_progress(lesson_id) | public.lessons(id) | CASCADE |
| lesson_signs(lesson_id) | public.lessons(id) | CASCADE |
| lesson_signs(sign_id) | public.signs(id) | RESTRICT |
| lessons(unit_id) | public.units(id) | CASCADE |
| practice_round_questions(revision_id) | public.exercise_revisions(id) | CASCADE |
| practice_round_questions(round_id) | public.practice_rounds(id) | CASCADE |
| practice_round_questions(question_id) | public.exercise_questions(id) | CASCADE |
| practice_rounds(user_id) | public.profiles(id) | CASCADE |
| practice_submissions(selected_option_id) | public.question_options(id) | CASCADE |
| practice_submissions(round_id, question_index) | public.practice_round_questions(round_id, question_index) | CASCADE |
| profile_achievements(user_id) | public.profiles(id) | CASCADE |
| profile_achievements(achievement_id) | public.achievements(id) | CASCADE |
| profiles(id) | auth.users(id) | CASCADE |
| question_options(question_id) | public.exercise_questions(id) | CASCADE |
| question_options(sign_id) | public.signs(id) | RESTRICT |
| question_responses(attempt_id) | public.exercise_attempts(id) | CASCADE |
| question_responses(question_id) | public.exercise_questions(id) | CASCADE |
| sign_images(sign_id) | public.signs(id) | CASCADE |
| units(course_id) | public.courses(id) | CASCADE |
| xp_awards(enrollment_id) | public.enrollments(id) | CASCADE |
| xp_awards(lesson_id) | public.lessons(id) | CASCADE |
| xp_awards(exercise_id) | public.exercises(id) | CASCADE |
| xp_awards(attempt_id) | public.exercise_attempts(id) | CASCADE |
| xp_awards(question_id) | public.exercise_questions(id) | CASCADE |

question_responses.selected_option_id has no direct SQL foreign key to question_options. Its permitted value is validated against the attempt's pinned question snapshot; it must not be drawn as a physical FK. Likewise, IDs held in JSON configuration and snapshots are logical contracts, not additional SQL foreign keys. Passwords and email confirmation credentials are managed by Auth and are not copied into profiles.

## 3.5.3 Data Dictionary

The following dictionary is generated from active schema metadata. PK marks primary-key membership, and FK names the physical reference. For a composite key, the named columns form one combined constraint. Nullable means SQL NULL is permitted. A dash in Default means no explicit database default; the caller or a trigger must supply required values. Defaults are SQL expressions or literals, not sample production records. timestamp with time zone stores an instant. numeric(6,5) has six total digits and five fractional digits. The CSV contains all 148 columns, and the JSON metadata retains checks, unique constraints, indexes and RLS policy definitions.

### achievements

Configurable achievement definitions. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| code | varchar(50) | No | UK | — | Unique achievement code. |
| name | varchar(100) | No | — | — | Achievement display name. |
| description | text | No | — | — | Descriptive text; requiredness follows Nullable. |
| metric | varchar(25) | No | — | — | Eligibility metric key. |
| threshold | integer | No | — | — | Eligibility threshold. |
| status | varchar(10) | No | — | 'published' | Achievement lifecycle: draft, published or retired. |
| icon | varchar(10) | No | — | 'trophy' | Built-in icon key. |
| is_secret | boolean | No | — | false | Conceal unmet achievement details. |
| hint | varchar(250) | No | — | '' | Secret achievement hint. |
| tier | varchar(20) | No | — | 'starter' | Achievement progression tier. |
| milestone_group | varchar(80) | Yes | — | — | Optional milestone family. |
| badge_design | jsonb | Yes | — | — | Validated optional badge appearance JSON. |

Constraints and unique indexes:

- achievements_tier_valid: "achievements"."tier" in ('starter','growing','steady','advanced','expert','veteran','elite','mastery','legend','grandmaster')
- achievements_milestone_group_nonblank: "achievements"."milestone_group" is null or length(btrim("achievements"."milestone_group")) > 0
- achievements_badge_design_valid: "achievements"."badge_design" is null or (
        jsonb_typeof("achievements"."badge_design") = 'object' and "achievements"."badge_design"->'version' = '1'::jsonb
        and "achievements"."badge_design" ?& array['version','border','pattern','decoration','finish']
        and ("achievements"."badge_design" - array['version','border','pattern','decoration','finish']) = '{}'::jsonb
        and "achievements"."badge_design"->>'border' in ('single','double','dotted','laurel')
        and "achievements"."badge_design"->>'pattern' in ('solid','rays','stars','diamonds')
        and "achievements"."badge_design"->>'decoration' in ('none','ribbon','wings','stars')
        and "achievements"."badge_design"->>'finish' in ('classic','soft','deep')) is true
- achievements_status_valid: "achievements"."status" in ('draft', 'published', 'retired')
- achievements_icon_valid: "achievements"."icon" in ('lesson', 'practice', 'xp', 'streak', 'trophy')
- achievements_code_nonblank: length(btrim("achievements"."code")) > 0
- achievements_name_nonblank: length(btrim("achievements"."name")) > 0
- achievements_description_nonblank: length(btrim("achievements"."description")) > 0
- achievements_metric_valid: "achievements"."metric" in ('completed_lessons', 'successful_practices', 'total_xp', 'streak_days', 'perfect_lessons', 'completed_courses')
- achievements_threshold_positive: "achievements"."threshold" > 0

### courses

Course metadata and cover configuration. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| title | varchar(150) | No | — | — | Content title. |
| description | text | Yes | — | — | Descriptive text; requiredness follows Nullable. |
| cover_config | jsonb | No | — | '{"text":"","font":"outfit","weight":"600","size":100,"angle":-18,"density":5,"style":"plain","tone":"sky"}' | Validated JSON cover appearance. |
| is_published | boolean | No | — | false | Publication/access eligibility flag. |
| created_at | timestamp with time zone | No | — | now() | Timestamp for created at. |

Constraints and unique indexes:

- courses_cover_config_valid: CASE WHEN jsonb_typeof(cover_config) = 'object' THEN coalesce(
 cover_config ?& ARRAY['text','font','weight','size','angle','density','style','tone']
 AND cover_config - ARRAY['text','font','weight','size','angle','density','style','tone'] = '{}'::jsonb
 AND jsonb_typeof(cover_config->'text') = 'string' AND length(cover_config->>'text') <= 32
 AND cover_config->>'font' IN ('outfit','sans','serif','mono','chalk')
 AND cover_config->>'weight' IN ('400','600','700') AND jsonb_typeof(cover_config->'weight') = 'string'
 AND cover_config->>'style' IN ('plain','pattern','corner','frame','split')
 AND cover_config->>'tone' IN ('sky','yellow','pink','ink','mint','lavender','peach','aqua','sand')
 AND CASE WHEN jsonb_typeof(cover_config->'size') = 'number' THEN (cover_config->>'size')::numeric BETWEEN 60 AND 180 AND mod((cover_config->>'size')::numeric,1)=0 ELSE false END
 AND CASE WHEN jsonb_typeof(cover_config->'angle') = 'number' THEN (cover_config->>'angle')::numeric BETWEEN -45 AND 45 AND mod((cover_config->>'angle')::numeric,1)=0 ELSE false END
 AND CASE WHEN jsonb_typeof(cover_config->'density') = 'number' THEN (cover_config->>'density')::numeric BETWEEN 1 AND 5 AND mod((cover_config->>'density')::numeric,1)=0 ELSE false END,
 false) ELSE false END
- courses_title_nonblank: length(btrim("courses"."title")) > 0

### enrollments

Unique learner/course membership. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| user_id | uuid | No | FK public.profiles(id) | — | Owning profile identifier. |
| course_id | uuid | No | FK public.courses(id) | — | Parent course identifier. |
| enrolled_at | timestamp with time zone | No | — | now() | Timestamp for enrolled at. |

Constraints and unique indexes:

- UNIQUE (user_id, course_id)

### exercise_attempts

Revision-pinned attempts with persisted queue state. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| enrollment_id | uuid | No | FK public.enrollments(id) | — | Learner/course enrollment identifier. |
| exercise_id | uuid | No | FK public.exercises(id) | — | Linked exercise session identifier. |
| revision_id | uuid | No | FK public.exercise_revisions(id) | — | Pinned exercise revision identifier. |
| state | jsonb | No | — | — | Saved queue, resolved IDs, version, feedback and event history. |
| replay | boolean | No | — | false | Whether this repeats a completed exercise. |
| perfect | boolean | No | — | false | Completed without any incorrect responses. |
| started_at | timestamp with time zone | No | — | now() | Timestamp for started at. |
| completed_at | timestamp with time zone | Yes | — | — | Timestamp for completed at. |

Constraints and unique indexes:

- one_active_exercise_attempt: UNIQUE (enrollment_id, exercise_id) WHERE "exercise_attempts"."completed_at" is null
- attempt_state_object: jsonb_typeof("exercise_attempts"."state")='object'

### exercise_questions

Stable question identities and private interaction configuration. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | text | No | PK | — | Record identifier. |
| exercise_id | uuid | No | FK public.exercises(id) | — | Linked exercise session identifier. |
| answer_type | text | No | — | — | Question interaction type. |
| prompt | text | No | — | — | Learner-facing question instructions. |
| sign_id | uuid | Yes | FK public.signs(id) | — | Reusable sign identifier. |
| target_word | text | Yes | — | — | Recognition or fingerspelling target. |
| answer_config | jsonb | No | — | '{}' | Private interaction keys, configuration and media references. |
| xp_value | integer | No | — | 0 | Allocated first-completion question XP. |
| sort_order | integer | No | — | — | Positive sibling display order. |
| active | boolean | No | — | true | Current authoring identity flag; historical IDs remain. |

Constraints and unique indexes:

- question_active_order: UNIQUE (exercise_id, sort_order) WHERE "exercise_questions"."active"
- question_type_valid: "exercise_questions"."answer_type" in ('multiple_choice','matching','sequencing','camera','fingerspelling')
- question_positive_order: "exercise_questions"."sort_order">0
- question_nonnegative_xp: "exercise_questions"."xp_value">=0

### exercise_revisions

Immutable private grading snapshots. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| exercise_id | uuid | No | FK public.exercises(id) | — | Linked exercise session identifier. |
| revision | integer | No | — | — | Exercise revision number. |
| questions | jsonb | No | — | — | Immutable question array including private answer keys. |
| created_at | timestamp with time zone | No | — | now() | Timestamp for created at. |

Constraints and unique indexes:

- UNIQUE (exercise_id, revision)
- revision_questions_valid: jsonb_typeof("exercise_revisions"."questions")='array' and jsonb_array_length("exercise_revisions"."questions") between 1 and 200

### exercise_unlocks

Permanent exercise access within an enrollment. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| enrollment_id | uuid | No | PK; FK public.enrollments(id) | — | Learner/course enrollment identifier. |
| exercise_id | uuid | No | PK; FK public.exercises(id) | — | Linked exercise session identifier. |
| unlocked_at | timestamp with time zone | No | — | now() | Timestamp for unlocked at. |

### exercises

Multi-question lesson exercise sessions. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| lesson_id | uuid | No | FK public.lessons(id) | — | Linked lesson identifier. |
| title | text | No | — | — | Content title. |
| sort_order | integer | No | — | — | Positive sibling display order. |
| is_required | boolean | No | — | true | Whether completion is needed for progression. |
| is_published | boolean | No | — | false | Publication/access eligibility flag. |

Constraints and unique indexes:

- UNIQUE (lesson_id, sort_order)
- exercises_positive_order: "exercises"."sort_order">0
- exercises_nonblank_title: length(btrim("exercises"."title"))>0

### learner_hearts

Shared learner heart balance and regeneration baseline. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| user_id | uuid | No | PK; FK public.profiles(id) | — | Owning profile identifier. |
| hearts | integer | No | — | 3 | Shared balance from zero to three. |
| regenerated_at | timestamp with time zone | No | — | now() | Heart regeneration time baseline. |

Constraints and unique indexes:

- learner_hearts_range: "learner_hearts"."hearts" between 0 and 3

### lesson_progress

Enrollment-specific lesson milestones. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| enrollment_id | uuid | No | PK; FK public.enrollments(id) | — | Learner/course enrollment identifier. |
| lesson_id | uuid | No | PK; FK public.lessons(id) | — | Linked lesson identifier. |
| perfected_at | timestamp with time zone | Yes | — | — | Timestamp for perfected at. |
| started_at | timestamp with time zone | No | — | now() | Timestamp for started at. |
| completed_at | timestamp with time zone | Yes | — | — | Timestamp for completed at. |

Constraints and unique indexes:

- lesson_progress_completion_valid: "lesson_progress"."completed_at" is null or "lesson_progress"."completed_at" >= "lesson_progress"."started_at"

### lesson_signs

Ordered many-to-many lesson/sign association. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| lesson_id | uuid | No | PK; FK public.lessons(id) | — | Linked lesson identifier. |
| sign_id | uuid | No | PK; FK public.signs(id) | — | Reusable sign identifier. |
| sort_order | integer | No | — | — | Positive sibling display order. |

Constraints and unique indexes:

- UNIQUE (lesson_id, sort_order)
- lesson_signs_sort_order_positive: "lesson_signs"."sort_order" > 0

### lessons

Ordered lesson material and XP budget. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| unit_id | uuid | No | FK public.units(id) | — | Parent unit identifier. |
| title | varchar(150) | No | — | — | Content title. |
| content | text | Yes | — | — | Markdown lesson material. |
| sort_order | integer | No | — | — | Positive sibling display order. |
| xp_reward | integer | No | — | 10 | Lesson XP reward/budget. |
| is_published | boolean | No | — | false | Publication/access eligibility flag. |

Constraints and unique indexes:

- UNIQUE (unit_id, sort_order)
- lessons_title_nonblank: length(btrim("lessons"."title")) > 0
- lessons_sort_order_positive: "lessons"."sort_order" > 0
- lessons_xp_nonnegative: "lessons"."xp_reward" >= 0

### practice_round_questions

Three revision-pinned recovery question positions. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| revision_id | uuid | No | FK public.exercise_revisions(id) | — | Pinned exercise revision identifier. |
| round_id | uuid | No | PK; FK public.practice_rounds(id) | — | Recovery round identifier. |
| question_index | integer | No | PK | — | Zero-based recovery position, 0 to 2. |
| question_id | text | No | FK public.exercise_questions(id) | — | Stable question identity. |

Constraints and unique indexes:

- practice_question_index: "practice_round_questions"."question_index" between 0 and 2

### practice_rounds

Heart-recovery practice sessions. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| user_id | uuid | No | FK public.profiles(id) | — | Owning profile identifier. |
| completed_at | timestamp with time zone | Yes | — | — | Timestamp for completed at. |
| created_at | timestamp with time zone | No | — | now() | Timestamp for created at. |
| invalidated_at | timestamp with time zone | Yes | — | — | Timestamp for invalidated at. |
| heart_restored | boolean | No | — | false | Whether this round already restored a heart. |

Constraints and unique indexes:

- practice_one_active: UNIQUE (user_id) WHERE "practice_rounds"."completed_at" is null and "practice_rounds"."invalidated_at" is null

### practice_submissions

Answers submitted for a recovery position. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | — | Record identifier. |
| round_id | uuid | No | FK public.practice_round_questions(round_id, question_index) | — | Recovery round identifier. |
| question_index | integer | No | FK public.practice_round_questions(round_id, question_index) | — | Zero-based recovery position, 0 to 2. |
| selected_option_id | text | No | FK public.question_options(id) | — | Selected choice identity; see physical FK inventory. |
| is_correct | boolean | No | — | — | Private choice key or graded response result. |
| submitted_at | timestamp with time zone | No | — | now() | Timestamp for submitted at. |

Constraints and unique indexes:

- practice_one_correct: UNIQUE (round_id, question_index) WHERE "practice_submissions"."is_correct"

### profile_achievements

Earned achievements belonging to profiles. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| user_id | uuid | No | PK; FK public.profiles(id) | — | Owning profile identifier. |
| achievement_id | uuid | No | PK; FK public.achievements(id) | — | Achievement definition identifier. |
| unlocked_at | timestamp with time zone | No | — | now() | Timestamp for unlocked at. |

### profiles

Application profile and authorization role linked to managed Auth. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK; FK auth.users(id) | — | Managed auth.users identity; profile PK and FK. |
| display_name | varchar(100) | No | — | — | Display name; not a credential. |
| role | varchar(10) | No | — | 'learner' | Application role: learner or admin. |
| timezone | varchar(64) | No | — | 'UTC' | IANA timezone for date-based behavior. |
| avatar | varchar(24) | No | — | 'wave' | Built-in avatar key. |
| featured_achievements | jsonb | No | — | '[]' | Array of up to three featured achievement IDs. |
| leaderboard_visible | boolean | No | — | true | Leaderboard visibility; defaults to true. |
| created_at | timestamp with time zone | No | — | now() | Timestamp for created at. |
| updated_at | timestamp with time zone | No | — | now() | Timestamp for updated at. |

Constraints and unique indexes:

- profiles_display_name_nonblank: length(btrim("profiles"."display_name")) > 0
- profiles_role_valid: "profiles"."role" in ('learner', 'admin')
- profiles_avatar_valid: "profiles"."avatar" in ('wave','love','owl','fox','star','rocket','sprout','compass')
- profiles_featured_achievements_valid: jsonb_typeof("profiles"."featured_achievements") = 'array' and jsonb_array_length("profiles"."featured_achievements") <= 3

### question_options

Stable choice identities and private correctness. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | text | No | PK | — | Record identifier. |
| question_id | text | No | FK public.exercise_questions(id) | — | Stable question identity. |
| option_text | text | No | — | — | Displayed choice text. |
| sign_id | uuid | Yes | FK public.signs(id) | — | Reusable sign identifier. |
| is_correct | boolean | No | — | false | Private choice key or graded response result. |
| sort_order | integer | No | — | — | Positive sibling display order. |
| active | boolean | No | — | true | Current authoring identity flag; historical IDs remain. |

Constraints and unique indexes:

- option_active_order: UNIQUE (question_id, sort_order) WHERE "question_options"."active"
- option_positive_order: "question_options"."sort_order">0

### question_responses

Individual idempotent answer submissions. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | — | Record identifier. |
| attempt_id | uuid | No | FK public.exercise_attempts(id) | — | Exercise attempt identifier. |
| question_id | text | No | FK public.exercise_questions(id) | — | Stable question identity. |
| selected_option_id | text | Yes | — | — | Optional choice ID checked against the pinned snapshot; no direct SQL FK. |
| answer_payload | jsonb | No | — | — | Selected choice, pairs, ordered IDs or server evidence ID. |
| is_correct | boolean | No | — | — | Private choice key or graded response result. |
| model_version | varchar(50) | Yes | — | — | Optional recognition model metadata. |
| recognition_confidence | numeric(6, 5) | Yes | — | — | Optional numeric confidence; precision 6 and scale 5. |
| submitted_at | timestamp with time zone | No | — | now() | Timestamp for submitted at. |

### sign_images

Ordered image guides for a sign. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| sign_id | uuid | No | FK public.signs(id) | — | Reusable sign identifier. |
| image_path | text | No | — | — | Owned sign-image object path. |
| label | varchar(100) | Yes | — | — | Optional administrator-defined image stage label. |
| alt_text | varchar(500) | No | — | — | Required accessible image description. |
| sort_order | integer | No | — | — | Positive sibling display order. |
| created_at | timestamp with time zone | No | — | now() | Timestamp for created at. |

Constraints and unique indexes:

- UNIQUE (image_path)
- UNIQUE (sign_id, sort_order)
- sign_images_alt_nonblank: length(btrim("sign_images"."alt_text")) > 0
- sign_images_order_positive: "sign_images"."sort_order" > 0
- sign_images_owned_path: "sign_images"."image_path" ~ ('^signs/' || "sign_images"."sign_id"::text || '/' || "sign_images"."id"::text || '[.](png|jpg|webp)$')

### signs

Reusable ASL vocabulary and demonstration metadata. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| gloss | varchar(100) | No | UK | — | Unique vocabulary label. |
| meaning | text | No | — | — | Sign meaning. |
| category | varchar(60) | Yes | — | — | Optional vocabulary grouping. |
| instructions | text | Yes | — | — | Optional signing guidance. |
| demo_path | text | Yes | — | — | Demonstration video object path. |
| media_previews | jsonb | No | — | '{}' | Object-path keyed encoded low-quality previews and dimensions. |
| is_published | boolean | No | — | false | Publication/access eligibility flag. |
| created_at | timestamp with time zone | No | — | now() | Timestamp for created at. |

Constraints and unique indexes:

- signs_gloss_nonblank: length(btrim("signs"."gloss")) > 0
- signs_meaning_nonblank: length(btrim("signs"."meaning")) > 0

### units

Ordered course units. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| course_id | uuid | No | FK public.courses(id) | — | Parent course identifier. |
| title | text | No | — | — | Content title. |
| sort_order | integer | No | — | — | Positive sibling display order. |
| is_published | boolean | No | — | false | Publication/access eligibility flag. |

Constraints and unique indexes:

- UNIQUE (course_id, sort_order)
- units_positive_order: "units"."sort_order">0
- units_nonblank_title: length(btrim("units"."title"))>0

### xp_awards

Authoritative ledger of historical, question, replay and material XP. RLS enabled: yes.

| Column | SQL type | Nullable | Key or reference | Default | Meaning |
|---|---|---|---|---|---|
| id | uuid | No | PK | gen_random_uuid() | Record identifier. |
| enrollment_id | uuid | No | FK public.enrollments(id) | — | Learner/course enrollment identifier. |
| lesson_id | uuid | Yes | FK public.lessons(id) | — | Linked lesson identifier. |
| exercise_id | uuid | Yes | FK public.exercises(id) | — | Linked exercise session identifier. |
| attempt_id | uuid | Yes | FK public.exercise_attempts(id) | — | Exercise attempt identifier. |
| question_id | text | Yes | FK public.exercise_questions(id) | — | Stable question identity. |
| source | text | No | — | — | XP award source classification. |
| amount | integer | No | — | — | XP amount awarded. |
| awarded_at | timestamp with time zone | No | — | now() | Timestamp for awarded at. |

Constraints and unique indexes:

- xp_first_question: UNIQUE (enrollment_id, question_id) WHERE "xp_awards"."source"='first_question'
- xp_replay_attempt: UNIQUE (attempt_id) WHERE "xp_awards"."source"='replay'
- xp_material_lesson: UNIQUE (enrollment_id, lesson_id) WHERE "xp_awards"."source"='material'
- xp_awards_nonnegative: "xp_awards"."amount">=0

### JSON and enforcement notes

- exercise_revisions.questions contains private correctness keys, options, recognition targets, media and configured XP. Learner projection removes correctness and replaces sign-tile meaning captions with generic labels.
- exercise_questions.answer_config stores interaction-specific pairs, sequence items, fixed references, ordered IDs or recognition configuration. Image references use the sign library; there is no active curriculum_images table.
- exercise_attempts.state stores unresolved queue, resolved IDs, occurrence version, feedback and idempotent event history. Submission identity and payload digest detect duplicates and conflicts.
- signs.media_previews stores compact encoded preview images and dimensions keyed by object path. Full videos and images remain in Storage.
- Database triggers and server routines additionally enforce hierarchy ownership, revision consistency, XP budgets, progression and eligibility. Structural DDL alone does not recreate these behaviors.
- question_responses.model_version and recognition_confidence are nullable fields. The inspected answer insertion path does not explicitly populate them. Their existence is not proof that every camera response persists these values.
- profiles.featured_achievements is a JSON array rather than a join table; referential validity is not represented by a SQL FK on the JSON contents.

### Source traceability and verification boundary

Primary sources: server/src/db/schema/index.ts and learning.ts; server/src/db/tables.ts; server/src/index.ts; server/src/guests.ts and db/finalGuestDatabase.ts; server/src/learningRuntime.ts, learningPublication.ts, learningImport.ts, curriculumAttempt.ts, curriculumGrading.ts and learningRecognition.ts; server/src/previewJobs.ts and mediaPreviews.ts; server/recognition/service.py and engine.py; client/src/pages/Live.jsx and recognition/useRecognition.js; docs/ASignLive-Recognition.md and Deployment.md. Active schema metadata was extracted from the compiled learning schema after a successful TypeScript build, without opening the production database.

Prepared 8 December 2026 from the local source tree. Hosted schema and deployed version were not queried. Section 3.6 and all its subsections are excluded pending the user's interface changes.
