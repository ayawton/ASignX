# Visual and fingerspelling exercises

Implementation reference — 27 November 2026.

## Exercise types

| Stored type | Learner task | Authoring requirements |
| --- | --- | --- |
| `choice` | Select a text answer | 2–6 choices; exactly one correct |
| `boolean` | Select True or False | Exactly two fixed choices; one correct |
| `recognition` | Produce one target sign using the camera | Published, linked sign supported by the running model |
| `fingerspelling` | Sign a word letter by letter, then submit | 1–20 uppercase letters; no spaces, J or Z; all letters model-supported |
| `watch_choice` | Watch a sign video and select a text answer | Published, linked prompt video plus 2–6 choices |
| `video_choice` | Select the video matching a written prompt | 2–6 distinct published, linked sign videos; exactly one correct |

Existing lesson definitions remain unchanged. Administrators choose exercise type,
target and answer choices in the lesson editor. Video selectors use existing sign
library records, rather than arbitrary external URLs. The preview shows the prompt
and media without starting a graded camera session. Published/used lessons remain
locked; a draft copy preserves word targets and video references for revision.

## Recognition and grading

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
