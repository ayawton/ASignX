# ASignX database

The active Drizzle schema implements the finalized **23-table** design in
[`Data-Dictionary.md`](../docs/final/Data-Dictionary.md) and
[`ER-Schema.md`](../docs/final/ER-Schema.md).

Application tables: `profiles`, `signs`, `courses`, `lessons`, `lesson_signs`,
`exercises`, `exercise_options`, `enrollments`, `lesson_progress`,
`exercise_attempts`, `model_versions`, `practice_attempts`,
`recognition_sessions`, `recognition_results`, `achievements`, `user_achievements`,
`learner_hearts`, `lesson_runs`, `lesson_run_questions`, `xp_awards`,
`heart_practice_rounds`, `heart_practice_questions`, `heart_practice_submissions`.
Supabase owns `auth.users`; authentication credentials are never duplicated.

## Setup and migration

Run commands from `server/`:

1. Set `DATABASE_URL` in `.env` to a current Supabase PostgreSQL connection string
   (see `.env.example`). Use a direct connection or session pooler for migrations.
   URL-encode special characters in the database password.
2. Run `npm install` if dependencies are missing.
3. Run `npm run db:migrate` to apply pending migrations.
4. Run `npm run db:check`. A healthy result has `connected: true` and empty
   `missing`, `unprotected`, and `legacy` arrays.
5. Run `npm run build` and `npm start` (or `npm run dev` during development).
   `GET /health/ready` returns 200 only when the database can be reached and all
   application tables exist; otherwise it returns 503.

The original departments/subjects migration is retained as migration history.
The next migration removes those tables and creates the application schema.
It refuses to discard legacy rows: export and clear any practice data first.
Use the migration runner on both fresh Supabase projects and projects with the
original migration already applied. Do not delete migration history or use
`drizzle-kit push` as a substitute: custom rules and grants are versioned SQL.
For an existing database created manually, reconcile its migration journal
before running migrations; the runner must not recreate existing tables.

On 2026-10-22 the saved database connection succeeded, both application migrations
were applied, and `db:check` reported no missing tables, unprotected application
tables, or legacy practice tables. `/health/ready` returned ready. The replacement
migration now tolerates already-absent practice tables while still refusing to
discard populated ones. Never put database credentials in frontend configuration.

## Course cover JSONB transition

Migration `20261130091606_course_cover_config` adds `courses.cover_config` and
backfills all eight graphic settings. Deploy it before starting the updated API.
New API writes and all course-list/detail reads use this JSONB recipe; the API
continues returning the existing flat `cover_*` fields so current editors and
learner clients remain compatible. JSON is bound through explicit text-to-JSONB
casts with the native postgres.js client.

The database validates the exact key set, text length, enums, numeric types and
integer ranges. The old eight columns remain deprecated compatibility mirrors.
The migration's trigger bridges old-column and JSONB writers during rolling
deployment; a changed JSONB recipe takes priority over simultaneous mirror edits.
Do not independently maintain the two representations. Retire the mirrors and
trigger in a later migration after old API deployments have stopped. This phase
does not reduce the physical column count yet. It changes the canonical storage
and adds database validation without dropping existing data.

The data dictionary documents the recipe. Lesson signs remain normalized in
`lesson_signs`; lesson IDs, publication, progress and awards are unchanged.

## Access and integrity

### Admin content deletion

Authenticated current admins can DELETE `/api/admin/courses/:id` and
`/api/admin/achievements/:id`. The corresponding administrator screens require an
explicit destructive confirmation. Both endpoints delete only the supplied UUID
in a transaction; malformed IDs return 400 and missing records return 404.

Migration `20261130115624_admin_content_deletion` changes owned-content foreign
keys to CASCADE. Course deletion removes lessons, question/option definitions,
lesson-sign links, enrollments, progress, attempts, runs and XP awards. It preserves
accounts, shared signs/storage videos, other courses and earned achievements.
XP totals and derived completion/streak metrics can decrease after deletion.

Practice questions and submissions referencing deleted exercises are removed.
Affected rounds receive `invalidated_at`: mixed rounds retain unrelated question
history but cannot resume or block creation of a new active round. Empty affected
rounds are removed. Existing awarded hearts are not retroactively removed.
Frozen-content guards still reject ordinary edits/deletions within a live course;
their narrow parent-deletion exception permits course cascades. Browser roles gain
no delete grants or policies. Achievement deletion removes earned links and featured
profile references under the same catalog lock used by automatic awarding.

Deletion tests use PGlite disposable databases, including published/used content,
mixed-course practice, preservation of unrelated data and rollback after failure.
Never verify the feature by deleting existing Supabase content without a separately
selected record and explicit user intent.

- Every application table enables RLS. Guests see published learning content;
  learners read only their own activity. Private history has no admin-wide
  browser policy. Backend connections are privileged and must still verify
  caller identity, role, ownership, and publication before acting.
- Browser writes are limited to the owner's `display_name` and `timezone`.
  Roles, enrollments, outcomes, rewards, and achievements are backend writes.
  Email-confirmed Auth identities receive a learner profile automatically; only
  confirmed identities are backfilled, without trusting role metadata.
- `exercise_options` and `model_versions` have no browser access. The future
  quiz API must select only option `id`, `exercise_id`, `option_text`, and
  `sort_order`, omitting the answer key. Private model artifacts stay private.
- Database triggers verify course membership, compute quiz/practice correctness,
  require correct answers to each exercise before completion, award configured
  XP, and prevent completed rewards from changing. Empty-quiz completion must
  be requested by the backend only after material has been viewed.
- Published/used question definitions and model records are frozen. Author quiz
  content in a draft lesson, then publish it; publication requires at least two
  options and exactly one correct choice for each exercise. Create a new lesson
  version for changes to a used quiz.
- Recognition sessions accept ordered stabilized predictions only while open.
  Ending a session composes text from known predictions meeting the recorded
  model threshold. The backend must obtain explicit opt-in **before creating a
  saved session**; guests and unsaved sessions stay transient. Store no frames
  or raw video. The schema deliberately has no camera payload columns.
- Achievement inserts validate their metric. Streaks use distinct learner-local
  dates of completion or successful practice, ending today or yesterday.
- Retry outcome inserts with the same UUID; use `ON CONFLICT DO NOTHING` for
  idempotent submissions. Complete lessons atomically using the existing
  `(enrollment_id, lesson_id)` row and preserve its first completion timestamp.

Private `model-artifacts` Storage setup and learning content seeding
are separate setup work. The frontend uses sample learning content and isolated guest
browser practice storage. No production lesson content or trained ML model is claimed by this schema.

## Verification

`npm test` runs migrations and behavioral checks against disposable local
PostgreSQL (PGlite), with minimal Supabase Auth/role prerequisites. It never reads
`.env` or connects to Supabase. Checks cover all 23 tables, RLS/column grants,
answer-key protection, signup roles, grading, one-time XP, publication,
recognition ordering, achievement eligibility, and account-deletion cascades.

`npm run build` checks the TypeScript implementation. `npm run db:generate`
generates future schema migrations; triggers and table/column grants must be
maintained in custom SQL migrations alongside the generated schema changes.

## Accounts and public access

The client now uses Supabase Auth for display-name/email/password signup,
confirmation, login, reset email/password update, persistent sessions, and logout.
Implementation follows the Supabase password authentication guide:
https://supabase.com/docs/guides/auth/passwords

1. Copy `client/.env.example` to `client/.env.local` and supply the project URL
   and public publishable key (legacy anon key also works). Never supply a secret
   or service-role key to Vite. Supply matching `SUPABASE_URL` and
   `SUPABASE_PUBLISHABLE_KEY` in `server/.env`, plus the corrected DATABASE_URL.
2. Enable email confirmations in Supabase Auth. Configure the site URL and allow
   the exact frontend `/auth/callback` and `/reset-password` redirect URLs,
   including callback query strings used for internal return paths. For local
   development the frontend origin is normally `http://localhost:5173`.
   Configure production email delivery/SMTP as required by your project.
3. Apply the existing migrations and verify readiness. No schema rewrite is
   required for this authentication implementation.
4. Run `npm run dev` in both client and server. Vite proxies `/api` to port 3000.
   In production serve `/api` from the backend under the frontend origin and
   configure SPA fallback for confirmation/reset and other internal routes.

Home/About, Live, Learn, sample lessons/practice and published course browsing
remain public. Profile and account Progress redirect guests to login with an
internal return path. Auth screens keep guest learning accessible. Published
courses support authenticated enrollment. Sample introductions stay separate
from account records; they do not grant XP, grades, streaks or achievements.
Existing local prototype profiles and progress are never promoted to accounts.
Guest practice uses a separate browser key. Practice answer checking now runs
on the server; answer keys are absent from the frontend lesson data.

`/api/me/profile` (GET/PATCH), `/api/me/progress` (GET), and
`/api/me/enrollments` (POST) verify the bearer token through Supabase Auth on
every request and require a confirmed email. Queries use only the verified
identity, never a caller-supplied user ID. Profile updates whitelist name and
zone; roles and emails are not editable there. Progress/rewards/streaks come
from database records. Invalid/missing sessions fail closed. Data failures return
sanitized errors. There are no public content/user management endpoints;
learning-content management requires the admin API described below.

Live remains local preview plus scripted results. Every demo session is transient
for guests and accounts. No save-history endpoint is enabled; recognition and
explicit opt-in must be implemented before persistent Live sessions are exposed.
Published course enrollment and the separate account lesson player support saved
grading and completion. The numbered sample lesson UI remains guest practice.
Account XP/achievements/streaks
can be read from valid database records; sample practice never writes them.

Run `npm test` in server (build, authentication boundary checks and the existing
20 database behavioral checks), and `npm test`, `npm run lint`, `npm run build`
in client. Local checks do not verify hosted Auth, email delivery, deployed RLS,
or remote migrations. Test signup → email confirmation → login → refresh →
profile save → logout → protected return, password recovery, and two-account
isolation against a configured project before release.



### Registration implementation

`client/src/registration.js` now submits the validated display name, email and
password through `supabase.auth.signUp`; confirmation password is checked only
in the form. The application never sends role/XP/prototype profile data at signup.
The Auth confirmation trigger creates the learner profile only once email_confirmed_at is set. A signup requiring email
confirmation shows a check-email step instead of pretending a user is logged in.
After confirmation the callback returns only to a permitted internal route.
The confirmation message does not disclose whether an address already exists.

`npm test` in client includes registration tests using the real Supabase SDK
with a mocked network response. They cover the signup payload, confirmation URL,
invalid details, missing configuration, unsafe redirects and provider errors.
These tests do not send emails or create hosted accounts.

The PostgreSQL DATABASE_URL is used by the backend database driver; Supabase Auth
uses the project's HTTPS URL and public publishable/anon key. The working database
connection cannot substitute for those Auth settings. See the frontend and server
`.env.example` files for the exact variable names. After adding them, restart both
development servers. Enable Email signup and Confirm email in the Supabase dashboard,
then allow the frontend origin's `/auth/callback` (including its `next` query) and
`/reset-password` URLs. Use the actual Vite port shown in the terminal.

### Verified local Auth configuration (2026-10-23)

The existing project URL and a verified public publishable key are now configured
in `client/.env.local` and `server/.env`. No secret/service-role key was used.
The live Auth settings endpoint confirms Email signup enabled, signup permitted,
and email auto-confirm disabled. Database readiness passes with all 16 tables
and RLS present. Site URL is now `http://localhost:5173`; callback query paths and
password-reset routes are allowlisted for local frontend ports 5173–5175.

Custom SMTP is currently OFF in this Supabase project. The default sender only
sends to project-team email addresses, with restrictive rate limits. Test using
your Supabase team email. Before allowing general users to register, configure
an SMTP provider and verified sender in Authentication → Emails → SMTP Settings.
Do not turn off email confirmation to bypass this requirement. Reference:
https://supabase.com/docs/guides/auth/auth-smtp

Local registration tests mock email delivery; an inbox-confirmation round trip
has not been performed. Use a password of your choice when testing the UI; no
permanent test account or password has been created by this implementation.

### Email confirmation flow

The check-email step now supports resending confirmation with a 60-second
cooldown. An expired/missing confirmation link offers an email-only resend form.
The login page still shows resend only after an email-not-confirmed response.
Resend responses do not expose whether an address exists.

`/auth/callback` now explicitly verifies the incoming link using Supabase,
including implicit token pairs, PKCE codes, or supported email token hashes.
The SDK's automatic URL processing is disabled on that route to prevent racing
the explicit verification. Credentials are removed from the address bar before
rendering the result. A previously persisted browser session cannot cause an
expired link to appear successful. Success requires `getUser` to confirm the
email through Supabase; no backend bypass or local confirmation flag is used.
Reset-password URL handling continues to use the SDK's existing recovery flow.

Client tests cover verification success, missing/expired/recovery links,
provider failures, unconfirmed users, existing-session isolation, safe redirects,
and the real SDK resend payload with mocked delivery. These do not prove inbox
delivery. SMTP remains a separate prerequisite for non-team recipients; setting
a From address alone does not authenticate a sender. Supply sending credentials
only through the provider/Supabase settings, never frontend environment variables.

### Gmail sender saved (2026-10-23)

The user saved custom SMTP in the Supabase dashboard. A fresh settings view
confirmed SMTP enabled, sender name ASignX, host smtp.gmail.com, port 465, and
a stored hidden password. The selected sender is xianreel2006@gmail.com. The
app password was entered by the user in Supabase, not read or stored in source.
This supersedes the earlier note that custom SMTP was OFF.

The account for the selected address exists, is not email-confirmed, and has an
application learner profile. An actual confirmation-resend request was attempted
with the configured public SDK client. Supabase returned HTTP 429,
`over_email_send_rate_limit` / `email rate limit exceeded`; Gmail authentication
and inbox delivery therefore remain unverified. The dashboard shows 30 emails
per hour and a 60-second per-user interval. The last confirmation email was over
60 seconds earlier. No rate limits were changed and no account was manually
confirmed. Retry after the project quota resets, then complete the inbox link.


### Profiles require email confirmation (2026-10-23)

Migration 20261022172738_confirmed_profiles is applied to the connected project.
Signup retains a pending Supabase auth.users record but creates no public.profiles
row. The Auth email_confirmed_at transition creates the learner profile, and
already-confirmed inserts also work. Role metadata is ignored; the default is
always learner. Repeated confirmation updates preserve existing profile details.
Profile inserts also require a verified Auth identity at the database boundary.
Activation depends on Supabase verification, not loading the browser success page.

The upgrade removes only old unconfirmed profiles with no personal activity. It
refuses to proceed if an unconfirmed profile has enrollments, practice, saved Live
sessions, or achievements, preventing cascade data loss. Auth records are preserved
so their confirmation links remain usable. Confirmed profiles are preserved.

Live verification after migration: one pending Auth identity, zero profiles, and
zero unconfirmed profiles. No email confirmation flag was manually changed.
All 25 backend tests pass, including delayed creation, repeated confirmation,
direct-insert protection, pending-account deletion, and upgrade data protection.

### Login implementation (2026-10-23)

The dedicated login page uses `loginAccount` to trim the email (never the password),
validate inputs, sign in through Supabase, and verify the returned identity using
`getUser`. Only email-confirmed accounts are accepted. Invalid credentials use a
generic message; confirmation resend is offered only after email-not-confirmed
errors. Resending uses the existing confirmation controls and cooldown.

Persistent sessions and auto refresh are explicit SDK settings. Session restoration
and incoming auth events are checked with Supabase outside the synchronous Auth
callback. Revisions prevent a slow restore/verification from reviving a session
after logout or replacing a newer login. A rejected restored session clears the
UI account state and asks the user to log in again. Backend personal endpoints
continue to verify each bearer token independently and enforce ownership.
Logout signs out the current session and clears the current UI state.

`client/scripts/login.test.mjs` covers the real SDK password-grant request with
mocked Auth responses, verified user retrieval, persistent storage and logout,
invalid/unconfirmed/rate-limited logins, revoked sessions, restore/logout races,
and exclusion of passwords from session storage. Client registration/confirmation
and route smoke tests, lint, production build, and 25 backend tests pass. A real
password login requires the user to enter their own credentials; no password was
requested in chat or saved by the implementation.

Browser verification also reached the live configured Supabase service: a dummy
invalid login was rejected with the generic credentials message, and guest access
to Progress redirected to `/login?next=%2Fprogress`. The login screen was visually
reviewed. A successful real-account login has not been performed without the
user's own confirmed account credentials; successful login/session behavior is
covered by the SDK tests described above.

### Server-side ASignLive recognition

Run `npm run recognition` alongside `npm run dev` to start the private Python
ONNX/MediaPipe service and the Express gateway. The client uploads bounded JPEG
frames; it downloads no trained models and performs no model inference. Model
files live under ignored `server/private/models`, outside client public assets.
Both services read a shared backend-only token from `server/.env`; the Python
service binds only to localhost. No frames or recognition history are persisted.
Setup, architecture, limits and checks are in `docs/ASignLive-Recognition.md` at
the repository root. Run `npm run test:recognition` for the Python/ONNX checks.

### Learner dashboard

### Admin course management

### Admin sign library

`/dashboard/admin/signs` lists, searches, creates, edits, and publishes vocabulary.
GET/POST `/api/admin/signs` and PATCH `/api/admin/signs/:id` use the existing
confirmed-admin middleware. Labels are trimmed and uppercased (up to 100
characters), meanings are required (up to 2,000), categories are optional (60),
and plain-text instructions are optional (6,000). Duplicate labels return 409.
Published sign text is read only through this API; create a new draft for changes.
These entries do not train or expand recognition models.

The draft lesson editor selects up to 50 distinct published signs and orders
them through `sign_ids`. Lesson saves validate publication and replace ordered
`lesson_signs` links in the same transaction as the lesson/questions. Invalid
sign selections leave the draft unchanged. Existing published/used lesson locks
also protect its sign links through this API. Learners receive only published
linked signs through the existing lesson endpoint. Demonstrations remain optional.

### Sign demonstration MP4s

Sign library entries now offer an optional MP4 upload after the sign is saved.
Both drafts and published signs may receive or replace a demonstration, separately
from the frozen sign text. Replacement affects all lessons using that sign.
The browser checks size (1 byte–20 MiB), MIME type, extension, and MP4 `ftyp`
header. It does not transcode; use browser-compatible MP4 such as H.264.
Uploads go directly to Supabase using the current user's token, never a secret key.
New files use `signs/<sign UUID>/<upload UUID>.mp4` with overwrite disabled.
POST `/api/admin/signs/:id/video` verifies the admin, sign-specific object path,
and existing Storage metadata/type/size before assigning `signs.demo_path`.
The backend does not independently decode or inspect video contents.

Provision `server/storage/learning-media.sql` through a trusted SQL connection
on each environment (separate from application Drizzle migrations, because
Supabase owns the Storage schema). It creates a private bucket with MP4-only
20 MiB uploads and policies for admin insertion, admin draft reads, published
sign reads, and admin deletion of unreferenced objects. No overwrite policy is
provided. This setup was applied and the bucket/policies inspected on the
connected project on 2026-11-01. Local policy regressions use disposable tables;
they do not replace live Storage HTTP verification.

Learner lesson responses include published sign object paths. The shared video
component obtains one-hour signed URLs, uses native pause/replay controls and
`preload="none"`, and offers Retry when a link expires or playback fails.
Learner lesson demonstrations request muted inline autoplay and loop, with native
pause controls retained. Browser/device settings may still require pressing Play.
Autoplay players use metadata preload; admin previews retain no preload and do
not autoplay or loop by default.
Published vocabulary media is readable under Storage policies without requiring
course enrollment, consistent with published learning content. Draft media is
admin-only; signed links remain valid until expiry. Old replaced files and failed
unattached uploads are cleaned up best-effort through Storage, never SQL row deletes.
Failed cleanup can leave unreferenced objects for an admin to remove later.
Uploading actual curated content and physical/browser playback remain live checks.

### Course management workflow

`/dashboard/admin` shows the admin system overview. Course management lives at
`/dashboard/admin/courses` and supports creating and editing drafts. The
workspace shows Manage courses only for a profile whose database role is admin.
Admins have a dedicated navigation containing overview, course management, profile, and
logout. After the profile role loads, `/dashboard` and learner workspace routes
redirect admins to `/dashboard/admin`. Learners retain their existing navigation.
Workspace role-loading failures offer retry and logout instead of showing the
wrong navigation. These UI redirects do not replace server authorization.
GET `/api/admin/overview` uses the same verified admin boundary and returns
aggregate learner, course/publication, lesson, enrollment, and completion counts,
plus the five most recently created courses. It exposes no learner identities
or private histories. Counts reflect saved database activity, not guest practice,
live camera usage, or service health.
The page loads management data through the protected API; learners receive an
access-denied message rather than the editor.

Every `/api/admin` request verifies a confirmed Supabase identity and then reads
the current `profiles.role` from the database. Missing/non-admin profiles return
403; roles from signup metadata or request bodies are never trusted.
GET `/api/admin/courses` lists draft and published courses. POST creates a draft;
PATCH `/api/admin/courses/:id` edits presentation in any course status, atomically.
Only title (trimmed, 1–150 characters) and description (up to 5,000 characters)
are accepted as editable course values. Deletion and role assignment are not
exposed. New users remain learners;
initial admin assignment is a trusted Supabase setup action.

Course titles in the admin list open `/dashboard/admin/courses/:id`.
GET `/api/admin/courses/:id` includes ordered lessons and their answer keys for
verified admins only. Learner lesson endpoints continue to omit answer keys.
POST `/api/admin/courses/:id/lessons` creates a draft lesson or updates the
`lesson_id` supplied in the body within that course. It accepts title, plain-text
content (up to 6,000 characters), positive lesson order, nonnegative integer XP,
and up to ten ordered questions. Questions have prompts up to 1,000 characters
and 2–6 nonblank choices up to 500 characters each, exactly one marked correct.
Unused draft question sets are replaced atomically when saved; temporary choice
and question IDs are not stable until publication. Duplicate lesson positions
return 409. Published courses and published/used lessons cannot be edited here;
create a new draft version for changes. The API also checks existing attempts
and completed progress, alongside the database's quiz-definition guards.

POST `/api/admin/courses/:id/publish` validates at least one lesson, nonblank
written material for every lesson, and valid answer choices for each question.
Questions are optional, consistent with the schema. It publishes every lesson
and the parent course together in a transaction. Course and lesson locks serialize
authoring with publication; failed validation leaves the course unpublished.
The UI asks for confirmation and explains that published content becomes read only.
Course archiving and copying are described below; no delete action is included.
Admin JSON requests allow up to 128 KiB;
other application JSON requests retain their existing limit.

The editor reuses the dashboard palette, typography, panels, buttons, and layout,
with a responsive course outline and labeled form controls. Local tests cover
validation, draft replacement, used/published guards, and atomic publication.
Live admin authoring and publishing still require a configured-project browser check.

### Dashboard behavior

### Course lifecycle

The course editor offers confirmed Archive course and Create draft copy actions.
POST `/api/admin/courses/:id/archive` hides a published course by clearing its
publication flag, retaining published lesson flags and every learner record.
An unpublished course with published lessons is displayed as Archived, including
in the overview counts. Archived lesson content is read only; course details and graphics remain editable.
Existing enrollment listings retain the unavailable course; course and lesson APIs
deny opening it while hidden. Historical progress and XP remain visible.
The existing Publish course action validates content and restores learner access.

POST `/api/admin/courses/:id/copy` atomically copies the course, ordered lessons,
questions, answer choices, and ordered sign links into new unpublished identities.
It appends “(draft copy)” to the title. It does not copy enrollments, submissions,
progress, rewards, or standalone practice. Shared sign records and demonstration
media are reused, not duplicated. Edit/rename and publish the draft independently;
existing learners are not automatically migrated and must enroll in the new course.
There is no version-family column; these copies are independent course records.
Course/lesson locks serialize copies against authoring. Existing database guards
remain enabled. Local regressions cover copied IDs/content/sign links, archive
edit denial, preserving attempts, and republishing. A hosted lifecycle and mobile
browser check remain outstanding.

The signed-in workspace has its own header and sidebar under `/dashboard/*`,
without the public Home, Our Story, or marketing footer. Its protected child
routes include Live, learning, courses, sample lessons, arcade, progress, and
profile. Shared learning links retain the workspace path; public preview routes
remain available separately. Route smoke tests cover this separation.

Normal login and safe fallback redirects now open `/dashboard`. Explicit internal
return destinations are preserved. The protected dashboard reads the existing
profile, progress, and published course services. `GET /api/me/enrollments` returns
only the verified user's saved enrollments, including courses no longer published.
Enrollment uses the existing idempotent POST endpoint; the dashboard updates its
course list after a successful save. Profile editing and logout remain available.
Independent loading/error states allow available sections to remain usable.

The dashboard does not create sample published courses or award practice XP.
If no courses are published, it displays an empty state and links to guest practice.
Published enrolled courses now offer Open course at
`/dashboard/learn/courses/:id`. `GET /api/me/courses/:id` requires a confirmed
identity and the caller's enrollment in a published course; invalid UUIDs return
400, and missing, unpublished, or unenrolled courses return the same 404.
It lists only published lessons in course order, with the caller's saved
start/completion status and configured XP reward. This read-only page creates
no progress or rewards. Empty courses show an explicit empty state.
Lessons open at `/dashboard/learn/lessons/:id`, separate from numbered guest
sample routes. `GET /api/me/lessons/:id` requires a confirmed identity, enrollment,
and both lesson and course publication. Invalid UUIDs return 400; unavailable
lessons return a generic 404. The response contains plain-text material,
published linked sign instructions, ordered exercise prompts, and explicitly
selected safe option fields, never answer keys. Published sign media paths are
included for signed video playback. The player renders text without interpreting HTML.
Loading the lesson returns the caller's saved progress and which questions they
have already answered correctly, while leaving answer keys private. GET creates
no activity. After reviewing the displayed material, the learner selects Continue:
POST `/api/me/lessons/:id/start` requires start_id, creates the enrollment/lesson progress row once, and creates or resumes a separate lesson run.
This is an explicit learner acknowledgment, not proof of attention or comprehension.
It is also the prerequisite for completing a lesson without questions.

POST /api/me/lessons/:id/attempt requires run_id, attempt_id, exercise_id and selected_option_id. It validates ownership, order, publication, hearts and option membership. The database grades the choice; caller correctness is ignored. A finalized run question cannot be reanswered. Incorrect choice answers advance and consume one heart; new runs can recover unearned question XP. The last answer finalizes the run. /complete checks a finalized result without granting again.

The player resumes the active run's first unanswered question. Completed runs show their score and awarded XP, with material review, saved-answer review and a separate retry/replay action. Choice selection checks automatically and shows feedback briefly before advancing. Review never awards XP. The saved lesson completion remains separate from single-run perfection and repeat XP. See Shared hearts and repeatable lesson scoring for the authoritative reward rules.

## Course cover settings

The course_covers migration adds cover_text (up to 32 characters, default empty), cover_style (plain or pattern, default plain), and cover_tone (sky, yellow, pink, ink; default sky) to courses. Admin course create/update validates these fields in every status; lesson-content restrictions remain unchanged. Public course listings include the cover settings. Draft copies retain them. Covers are rendered from text and CSS; no Storage bucket or image upload is required. Run npm run db:migrate before using the new editor.

Course cover font migrations add cover_font (outfit, sans, serif, mono, chalk; default outfit) and cover_weight (400, 600, 700; default 600). Admin course writes validate these allowlists; public listings expose them and draft copies preserve them. These fields affect graphic text only.

The course_cover_density migration adds cover_density, an integer from 1 to 5 validated by the admin API (default 5). Listings and draft copies preserve it.

The course_cover_angle migration adds cover_angle (integer -45 to 45 validated by the admin API, default -18). Admin editing, public listings and draft copies preserve it.

Cover style allowlist also accepts corner, frame and split. Cover tone also accepts mint, lavender, peach, aqua and sand. Existing varchar fields accommodate these values; no migration is required. Existing publication restrictions apply.

Admin PATCH /courses/:id allows title, description and validated cover settings in draft, published and archived states. It never updates publication status, lessons, questions, rewards or learner records. Published presentation edits are visible immediately; archived courses remain hidden. Lesson-content protections and draft-copy workflows remain in force.

The course_cover_size migration adds cover_size (integer 60–180 validated by the admin API, default 100). Course presentation writes, listings and draft copies preserve it.

GET /api/me/enrollments includes course cover settings alongside the caller's enrollment records, enabling overview thumbnails. Ownership filtering remains unchanged and archived courses remain unavailable for learning.

GET /api/me/courses/:id returns saved cover settings for the learner course banner after checking enrollment and course publication. Internal enrollment identifiers are omitted from the response.

## Retrieval performance and measurement

GET /api/me/dashboard verifies the session once and returns {resources, errors} for profile, progress, enrollments and published courses. Independent reads run concurrently within the existing five-connection pool; failures remain scoped to their dashboard section. Existing individual endpoints remain available. Progress, learner lesson detail, admin course detail and admin overview also parallelize independent reads after required authorization/access checks. Writes and transactional locks retain their ordering.

All /api GET JSON responses include Server-Timing with auth, app and total durations in milliseconds. App time includes query execution, connection waits, role checks and response assembly; it is not pure SQL time. Browser network time is additional. Timings contain no tokens or personal data. Personal endpoints remain no-store; identity and role checks are not cached. Existing database indexes and the shared prepare:false pool remain unchanged.

A read-only development benchmark on 2026-11-02 measured an initial connection around 551ms, warm SELECT 1 round trips 86–87ms, and representative progress queries at 520–524ms sequentially versus 175–177ms in parallel. These are local-to-Supabase measurements, not end-to-end browser timings or a production guarantee.

Enrollment retrieval (including the aggregate dashboard) returns total_lessons and completed_lessons, counting published lessons and completed progress only for the caller's enrollment. These counts share the existing enrollment query, without extra dashboard requests.

Enrollment summaries also return started_lessons, counted from published lessons with started progress for the caller's enrollment. This supports overview continuation labels without additional requests.

## Mixed lesson answer types

Exercises support choice, boolean and recognition answers. Immutable attempts store detected labels and confidence. Choice/boolean attempts select a real option; recognition attempts use no options and a NULL selected_option_id. The database checks the detected label against the target sign and the 0.8 confidence threshold. Browser inserts remain forbidden.

GET /api/me/lessons/:id returns answer_type, safe target sign labels and the caller's saved evidence. Options and selected-option IDs are omitted for recognition questions because recognition uses trusted evidence instead of options. POST /attempt accepts option IDs for choice/boolean and rejects all client-submitted recognition grades. Typed answers are rejected by authoring and learner endpoints. Existing single-choice submissions remain compatible and retry IDs remain idempotent. A completed run rejects new answers; completed lessons may start separate runs under the heart/XP rules below.

GET /api/admin/recognition-signs obtains supported static/dynamic labels, model metadata fingerprint and threshold from the private service /capabilities endpoint. It is admin-only; neither endpoint exposes model paths, landmarks or weights. Camera targets must be published, linked lesson signs whose gloss exactly matches a supported label. Run/restart npm run recognition after updating the service.

POST /api/me/lessons/:id/recognition binds an opaque camera session to the authenticated learner, lesson, exercise and expected sign. POST /api/me/lesson-recognition/:session/frames accepts JPEG only (256KB limit); DELETE closes it. Each request verifies identity and session ownership. Session creation and persistence check enrollment, publication, lesson-start state and completion. Inference is serialized per session; sessions expire after 60 seconds idle or five minutes total, with at most two per learner and 64 gateway sessions. Only stabilized service emissions at confidence >=0.8 may create immutable attempts; no client label/confidence is accepted. Frames are processed without storing images. A run completes when every question has a finalized answer. Camera questions finalize only on a correct trusted prediction; choice mistakes advance and consume one heart. Run XP follows the rules below.

Verification: mixed-type integration tests use disposable PostgreSQL with real routes/triggers and a mocked inference transport to check grading, typed-answer rejection, answer privacy, session ownership and saved evidence. Separate Python tests run real static/sequence model fixtures and service authorization/capabilities. Neither establishes live-camera accuracy across signers.

Migration remove_typed_answers restricts the exercise type constraint to choice, boolean and recognition. It refuses to apply if a database still contains typed exercises; no exercise rows or saved recognition evidence are deleted. The response_text column remains for detected sign labels.

## Shared hearts and repeatable lesson scoring

Heart/run tables record attempts, question XP allocations and perfection. Progress stores start, first completion and perfection timestamps. XP lives exclusively in xp_awards; account totals and total-XP achievement eligibility sum that ledger. Completion requires a finalized run and may include wrong choice answers.

learner_hearts stores a balance from 0–3 and a regeneration anchor. Every graded mutation regenerates and locks that learner row before run writes; idle whole 30-minute intervals restore one heart, capped at three. Wrong choice/boolean submissions decrement once. Duplicate answer IDs return the saved result without a second deduction or reward. An answered run question cannot be changed. Missing camera detections, camera mismatches and service errors never deduct hearts. A zero balance returns 423 before graded progression; practice and material reads remain available.

POST /api/me/lessons/:id/start requires start_id (UUID), resumes the existing active run or creates one. Retrying a start ID returns that same run, even if its response was lost. POST /attempt requires run_id, attempt_id, exercise_id and selected_option_id. The server enforces question order, option membership, ownership, publication and heart availability. Each finalized answer updates the run; the last answer finalizes it atomically. POST /complete is an idempotent result check, not a bypass. GET lesson includes the latest/active run with safe saved answers. Recognition session creation also requires run_id and binds it to the current unanswered question.

Run question weights snapshot choice=30, boolean=20 and recognition=50, renormalized for present types. Largest-remainder rounding allocates whole XP deterministically while preserving the configured lesson reward. xp_awards uniquely claims (enrollment, exercise) on a non-replay run's completion, so repeated correct answers cannot duplicate first-time XP. A lesson is perfected only by a single fully correct run. Replays started after perfection earn floor(correct weighted XP * .25), including zero for an incorrect-only replay. No-question lessons award their initial configured XP once but never unlock replay XP.

GET /api/me/hearts returns the regenerated balance, server_time and next_heart_at. POST /practice/start resumes/creates a private practice round containing three multiple-choice or true-or-false questions from completed, published lessons (repeating eligible questions if necessary). POST /practice/answer requires round_id, attempt_id, question_index and selected_option_id. Wrong answers stay on the question without penalties. Three correct answers complete a round and restore one heart when the balance is below three. Practice is available at full hearts and does not affect XP or lesson progress. Owners are checked on every round operation; round content and submission history are not browser-readable.

All heart/run/reward writes are backend-only. New tables enable RLS; only own heart/run read policies exist. A unique partial index allows one active run per enrollment/lesson. Shared row locking serializes hearts, answer deductions, rewards and practice across tabs. Account deletion cascades the new activity. Regression tests cover offline regeneration, pause/resume, first-time recovery, single-run perfection, score-based replays, duplicate requests, camera isolation and account deletion.

Live PostgreSQL-driver verification: from server, run node scripts/check-gamification.mjs after npm run build, with DATABASE_URL configured. It uses the application's Drizzle-configured PostgreSQL client and creates temporary lesson/run/practice fixtures for an existing learner inside a transaction that always rolls back, and verifies heart timestamps, grading and relational practice data. Timestamp parameters use ISO strings to match the configured driver.


## Normalized learning records

Migration normalize_learning_records preserves per-enrollment XP totals while importing legacy progress XP and completed-run XP into xp_awards. Historical first-question claims become zero-value claim entries so they prevent duplicate rewards without counting imported XP twice. New first_question, replay and material awards share this ledger; run API xp_earned remains a derived field. No cached XP balance is stored.

Heart practice rounds own three indexed heart_practice_questions; heart_practice_submissions records each immutable answer and derives correctness from its option. Correct count is calculated, with one successful submission per question. Round completion and the one-heart reward remain transactional. Old JSON (including double-encoded arrays) is backfilled and removed; inconsistent histories abort migration. Old submission timestamps were unavailable, so imported submissions use round.created_at.

Model fingerprints are unique optional metadata on model_versions, referenced by recognition attempts; artifact_path is optional for externally loaded models. Synthetic recognition options are removed. Run/question/attempt and XP parent relationships are checked by triggers. The migration aborts on relationship inconsistencies or changed XP totals. Dormant Live/practice/achievement tables remain for their distinct feature contracts.

Verification on 2026-11-02: normalization applied to the connected Supabase project; readiness found no missing or unprotected application tables. Live aggregate XP stayed 95, with 47 exercise attempts and five practice rounds preserved. Backfill produced 15 practice questions and 18 submissions. The configured-driver rollback check passed lesson start/grading and heart restoration. Server regression tests: 31 passed; client lint/build/tests passed. Browser interaction and live-camera accuracy were not reverified for this schema change.

## Answer feedback performance

Grading keeps server verification and the shared heart lock. Heart regeneration uses one atomic upsert; answer requests avoid duplicate heart/access reads and use INSERT RETURNING for the saved grade. Question order and pending count are fetched together. Only the final answer triggers run finalization; first-question XP claims are inserted in one batch. Run metadata, XP and safe answers are returned in one query. All changes commit before successful feedback. No answer keys or private grades are cached in the browser. Server-Timing covers writes as well as reads, separating auth and application duration.

Measured on 2026-11-02 using the same configured-driver rollback fixture: a correct answer that completes a one-question lesson used 25 application SQL calls / 4586 ms before consolidation and 11 calls / 1938 ms afterward (about 58% lower elapsed time). This measures the grading transaction body over the live database connection, excluding HTTP/session verification and transaction commit; network timing varies. Regression budgets cover final and intermediate choice answers, duplicate submissions, unauthorized requests, invalid options, heart deductions and fractional regeneration time. Existing client checks and all 31 server checks passed; the expanded database tests also passed. Browser and live-camera latency were not measured. No database migration is needed for this optimization.

## Course and lesson text imports

The admin router mounts import preview/save endpoints behind authenticate and requireAdmin. Imports reuse lesson validation and a batched child-row writer shared with manual authoring. Saving reparses and revalidates every lesson/reference inside one transaction; no new tables or migration are needed. The admin JSON body limit is 256 KB; imported text itself is limited to 100 KB. See [Course text import format](../docs/Course-Text-Import.md) for endpoints, templates, count/field limits, draft locks and request-ID retry semantics. Verification: npm test includes import regression tests; node scripts/check-course-import.mjs exercises the configured driver with all fixture writes rolled back.

## Practice schema rollout

The `simplify_practice` migration renames the existing Practice tables in place and retires `practice_attempts`, `recognition_sessions`, `recognition_results`, and `model_versions`. It preserves saved grades, detected signs, confidence scores, and the historical model version label on linked exercise attempts. It stops if the three legacy history tables contain records. Learners can practice exercises from completed lessons at any heart count. A successful practice round can restore a heart below the cap of three, and automatic heart regeneration runs on a 30-minute interval.

### Production rollout

1. Verify the release branch contains the production guest-template hotfix and the Practice changes. Build and test the API and frontend from the same release candidate. Verify that the production migration journal matches the existing schema and that you have a usable backup.
2. Schedule a release window. Run `npm run db:migrate` from `server/` against the production database using the migration credentials. The Railway API runtime checks schema readiness and the separate Docker `migrations` target runs migrations. The old API can fail on endpoints that depend on renamed tables immediately after the migration commits.
3. Release the matching backend on Railway and confirm `/health/ready` returns `200`. Then promote the matching Vercel frontend. If merging to the production branch triggers both automatically, coordinate promotion or use a release window that allows for the frontend and API to update at different speeds.
4. Run `npm run db:check` against production. Verify that historical attempt counts and model labels were preserved, then check lesson progress, Practice, heart recovery, and guest access on the live site. Update the manuscript's production ERD after verification.

### Badge collections and discovery challenges

The badge catalog supports Gallery and List views with search and status filters. Both views show 12 badges per page with Previous/Next controls and a result range. The desktop gallery has four badges per row, reducing to two on tablets and one on phones. Search and status changes reset the page; switching views preserves it. Selecting a badge opens the Inspector. Preview Studio shows locked and earned learner states and supports an optional secret hint. These views share one catalog.

The badge_collections migration adds is_secret (boolean, default false) and hint (varchar(250), default empty) to achievements. Published secret badges are returned by the learner API as anonymous discoveries until earned. Their name, metric, target, icon, and progress are omitted. Direct catalog reads by anonymous or authenticated database roles expose published non-secret definitions. Admins use the server role to manage all definitions.

Additional metrics are perfect_lessons and completed_courses. perfect_lessons counts distinct lessons with a completed perfect run, including perfect replays. completed_courses counts enrolled published courses with at least one published lesson and completion records for every published lesson. Existing badge awards remain permanent when course content changes. New families include lesson milestones at 10 and 25, Practice milestones at 15 and 50, 500 XP, a seven-day streak, and a completed course. Clean Sweep is a secret published badge at three different perfect lessons. Steady Hands begins as a draft at ten.

Guest sessions use the same rules against their temporary database. The guest catalog is a snapshot loaded when the temporary store starts. New catalog changes reach a new store after the existing store is released.

### SVG badge designer

The additive `20261127180000_badge_designer` migration adds `tier` (starter by default), nullable `milestone_group`, and nullable `badge_design` JSONB to `achievements`. Existing designs remain NULL and keep their temporary artwork. The award association and existing earned progress are unchanged. Apply this migration before running the matching API (`npm run db:migrate` in `server/`). The badge collections and designer migrations were applied to the existing Supabase database and journaled on 27 November 2026; local API readiness and a fresh guest progress request were verified afterward.

Preview Studio has Details and Designer tabs with one save action. Metric selects the center icon and category palette; tier selects circle, shield, hexagon, or ornate seal. The designer provides borders, patterns, decorations, color depth, live previews, unused-combination shuffle, and undo/redo. Milestone grouping is optional. Tier suggestions require explicit admin application and never rewrite stored tiers. Standalone challenges may use any tier. This release retains the six existing threshold metrics; composite challenge conditions and earned-by percentages are future work.

The API and database validate the version-1 recipe independently. Unknown fields, SVG markup, versions, and option values are rejected. Client duplicate warnings compare category, tier, and canonical recipe; duplicate artwork does not block awards. Old-client PATCH requests that omit design fields preserve the stored design, tier, and group. Hidden secret badges omit all three new fields until earned. Guest templates and catalog snapshots include the fields and keep all awards isolated to the temporary session store.

Runtime routes use parameterized postgres.js SQL with the driver's native JSON and date codecs. Drizzle is retained for schema definitions and migrations. An unused runtime Drizzle wrapper was removed because it replaced the shared client's JSON serializer and caused badge saves to fail before reaching PostgreSQL. `tests/database-client.test.mjs` checks the actual runtime codec setup independently of the SQL mocks.

`/health/ready` and `npm run db:check` also verify the achievement columns so a database missing the badge migrations cannot appear ready.

Design conventions and source references are recorded in [the shared design system](../docs/Design-System.md).
The [achievement manuscript reference](../docs/final/Achievement-Badges-Manuscript-Reference.md) documents actual module behavior, seed badges, data fields, limitations, and the verified Supabase migration rollout on 27 November 2026.
