# Visual and fingerspelling exercises

Implementation reference — 27 November 2026.

## Exercise types

| Stored type | Learner task | Authoring requirements |
| --- | --- | --- |
| `choice` | Select a text or video answer | 2-6 choices; exactly one correct; each choice may reference any published library sign video; optional question video |
| `boolean` | Select True or False | Exactly two fixed choices; one correct |
| `recognition` | Produce one target sign using the camera | Published, linked sign supported by the running model |
| `fingerspelling` | Sign a word letter by letter, then submit | 1–20 uppercase letters; no spaces, J or Z; all letters model-supported |
| `watch_choice` | Watch a sign video and select a text answer | Published library prompt video plus 2–6 choices |
| `video_choice` | Select the video matching a written prompt | 2–6 distinct published library sign videos; exactly one correct |

Existing lesson definitions remain unchanged. Administrators choose exercise type,
target and answer choices in the lesson editor. Video selectors use existing sign
library records, rather than arbitrary external URLs. The preview shows the prompt
and media without starting a graded camera session. Published/used lessons remain
locked; a draft copy preserves word targets and video references for revision.

Authoring sign previews are explicit inline toggles. Selecting a sign does not
load its video. Opening the toggle starts muted, looping autoplay with controls;
closing, changing the sign, collapsing its section or opening another preview
stops playback. One shared coordinator covers Lesson signs, question/choice media
and the searchable picker. Missing clips disable the preview button.

The full question preview uses a reusable content modal, separate from compact
confirmation dialogs. It renders current unsaved text and choices, permits local
answer feedback, and never saves attempts, XP, hearts or progress. Camera previews
describe the task without requesting camera permission. X, Escape and backdrop
close the modal, stop media and restore focus. No database changes are needed.

The editor now exposes four types: Multiple choice, True/false, Sign with camera,
and Fingerspell a word. Watch-and-choose and video-choice remain accepted stored
and text-import formats; editing them presents Multiple choice and preserves their
media links. Saving a revised draft uses `choice`. Each answer independently uses
Text or Video; both Multiple choice and True/false may attach a question video.
Published lessons are not rewritten. Existing `exercises.sign_id` and
`exercise_options.sign_id` fields store these references, so this consolidation
requires no additional database columns. Media may use any published library sign.
Only camera targets must be linked to the lesson. Video distractors and optional
question videos do not automatically add Lesson signs, including during text import.
Image choices and sign-image uploads are deferred.

Migration `20261128194217_library_exercise_media` updates the publication function
to allow published library media outside Lesson signs, including legacy video
types, while keeping camera targets lesson-linked and rejecting unpublished media.
Apply it before using unrestricted videos with legacy watch/video-choice records.
The command-line application attempt on 29 November 2026 was blocked by a database
connection `EACCES`; the migration passed disposable-database tests but has not been
confirmed applied to hosted Supabase. Run `npm run db:migrate` from `server` in an
environment with database access before deployment.

If migration reports `exercise_options.sign_id already exists`, the manually
applied visual schema may lack the migration name expected by Drizzle 1.x.
From `server`, run `npm run db:repair-visual`. This verifies both columns,
constraints and functions before reconciling only the visual migration journal
entry, preserves any existing audit hash and all learner data, then runs pending
migrations normally. It refuses incompatible schemas or ambiguous history.

## Recognition and grading

### Attempt order and save feedback

Lesson exercises follow their authoring order. Multiple-choice answers (text,
video and mixed choices) are randomized by default. The server derives stable
option IDs from the attempt ID and each choice ID, so refresh, resume and
submission retries preserve their displayed order. True/false keeps True then
False. Grading uses choice IDs and stored correctness; XP remains tied to exercise
IDs. Existing active attempts keep their stored exercise positions.

The editor retains alternate answer-type inputs in memory while editing a
question. Switching back restores them; only the active type is saved. Closing
or discarding the editor removes these temporary alternatives.

Question and answer videos autoplay muted and loop, with playback controls. A
shared playback group permits side-by-side answer videos; other groups pause.
This also applies to the local question-preview modal. Individual sign previews
remain one-at-a-time toggles. Media is paused on unmount/close.

Lesson/question editor headers show Saved, Unsaved changes or Not saved yet from
their confirmed baseline and IDs. Saved-item removals confirm before changing the
draft and are applied only on Save lesson. Guest learner feedback explicitly says
Saved for this session. These UI indicators introduce no persistence columns.

Apply pending migrations, including `20261129123920_choice_order_correction`,
with `npm run db:migrate`. The correction removes the unused exercise-order
setting; the earlier migration remains in history. Choice permutations need no
new database columns. Rebuild the guest template/backend as part of deployment.

Lesson camera frames use the existing private recognition service. The browser
cannot provide its own recognized text, confidence, correctness or XP. Only service
emissions with finite confidence between 0.8 and 1 are accepted.

Word sessions retain a server-side prefix of the target. Each accepted letter
advances one position. Uncertain frames and mismatching letters provide practice
feedback without consuming hearts or finalizing the question. Consecutive identical
letters require two hand-free service responses before the repeated letter can
advance. After capture, the learner explicitly submits the spelling. Capture alone
does not create an attempt. Restarting the camera starts fresh capture.

The submit endpoint verifies session ownership, current run position and published
lesson availability. Database grading compares trusted spelling evidence to the
stored target at the same confidence threshold. Submission retries return the saved
result and do not create duplicate attempts or XP. Existing session limits and
expiry apply. Camera or recognition failures are technical errors, not wrong answers.

## Video behavior and privacy

Videos use the existing signed learning-media URL flow, playback controls, replay,
loading, error and retry states. Exercise videos do not autoplay. Playing one pauses
other videos. The radio answer sits outside the video controls, so playing a video
does not select or submit that answer. Video choices use neutral numbered labels;
learner exercise responses omit correctness flags, media sign IDs and their glosses.
Storage URLs remain visible to the browser as required for playback; they are not
an anti-cheating boundary.

Video-choice and watch-choice exercises join completed-lesson Practice. Camera word
spelling remains in lesson runs: the existing three-question Practice store supports
option-based submissions, not camera evidence. This is an explicit scope boundary.
XP uses existing lesson budgets (weights: choice/video 3, boolean 2, sign 5, word 6).
Existing completion, heart cooldown and achievement calculations remain in use.

Guest learners use the same routes backed by their isolated temporary database.
Guest grading and recognition-session state do not write learner activity into the
production database and are removed with guest-session cleanup.

## Database and deployment

Migration: `server/drizzle/20261128010000_visual_exercises/migration.sql`.

- `exercises.target_word`: nullable varchar(20); required only for fingerspelling.
- `exercises.answer_type`: extends the existing enum check with the three new types.
- `exercises.sign_id`: also references the question video for watch-choice exercises.
- `exercise_options.sign_id`: nullable sign-library foreign key for video choices.
- Grading and publication triggers validate the new configurations. No tables or
  existing learner records are removed.

Deploy this migration before starting the updated backend, because lesson reads
reference the new columns. Run `npm run db:migrate` from `server`, with the intended
database environment configured. Rebuild the guest template/backend image when
deploying; the template is generated from the complete migrations directory.
Camera exercises require a running recognition service and supported model labels;
camera permission requires HTTPS or localhost. A production build does not verify
real camera recognition quality or video playback availability.

The migration was applied to the configured Supabase project on 27 November 2026
through its SQL editor after the command-line connection returned EACCES. The
transaction recorded hash `52fc1c514df16fc12ff436fbb847d56776200ced329f60df9038c252ceec3f88`
with migration timestamp `1795827600000`. Verification found both new columns,
exactly one corresponding journal entry, and 11 existing achievement awards.
Existing hosted application builds are not deployed automatically by this change.
