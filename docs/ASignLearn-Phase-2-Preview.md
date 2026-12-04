# ASignLearn phase 2: navigable design preview

Date: 1 December 2026. Status: implemented local prototype, pending design review.
Behavior reference: [phase 1 specification](ASignLearn-Phase-1-Specification.md).

## Open the preview

From `client/`, run `npm run dev:learn-preview`. This opens
`http://127.0.0.1:5175/learn-preview.html` when that port is available. If port 5175
is occupied, Vite automatically tries the next available port and opens the preview
there. Use the address printed in the terminal. Authentication, the API server and
Supabase are not needed for these screens.

`npm run build:learn-preview` creates the separate `dist-learn-preview/` build.
Serve that directory to inspect the built preview. The normal `npm run build`
continues to build the live application entry; it does not include the prototype.

## Screens and actions

All paths below follow `learn-preview.html#`.

| Path | Review |
|---|---|
| `/` | Continue/start an exercise, course progress and practice shortcut |
| `/catalog` | Search, enrolled course and proposed future course layouts |
| `/course` | Unit path, completed/current/locked lessons and next action |
| `/unit/foundations` | Unit lesson list |
| `/lesson/abc` | Material/exercise tabs, required/optional activities and saved attempts |
| `/exercise/recognize` | Text comprehension choices, true/false and watching a sign to choose its meaning |
| `/exercise/visual` | Image/video choice slots, matching and sequencing |
| `/exercise/sign` | Simulated camera signing and fingerspelling |
| `/exercise/mixed` | Every answer interaction in one optional sample |
| `/interactions` | Five interaction families with ten format samples |
| `/practice` | Three correct responses restore one heart, up to three |
| `/results/recognize` | Actual sample completion, accuracy, mistakes and awarded sample XP |
| `/review/recognize` | First responses and repeated corrections; complete the exercise first |
| `/progress` | Counts computed from local completions and sample reward total |
| `/admin` | Edit nested draft, add units/lessons/exercises/questions, reorder siblings, preview and publish locally |
| `/guide` | Instructions and preview boundaries |

Header Preview controls provide normal, loading, error/retry, first-run and guest
expiry states, learner/guest wording, heart controls and a confirmed progress reset.
The builder's own preview controls can load a publishable sample, so both validation
errors and the successful publishing dialog can be reviewed. Changes require Save
draft; reordering changes positions without replacing IDs. The builder draft is
separate from the fixed learner fixture and does not publish into it.

## Behavior demonstrated

Interaction revision approved on 1 December 2026: retain text multiple choice and
true/false for material comprehension. Treat text/image/video choices as formats
of one family, with media on the prompt and/or options. Remove standalone typing.
Matching connects ASL media to meanings. Sequencing offers arranging fingerspelling
videos and watching fingerspelling before ordering letter tiles; repeated letters
retain separate tile identities. Camera signing and camera fingerspelling remain.
The gallery groups these into five families with ten sample formats.

The revised fixture uses a new v2 browser-storage namespace. It starts a fresh
sample without deleting or reinterpreting any previous v1 preview data. Real learner
history is unaffected; the future migration still must preserve historical records.

- Wrong submissions remove one heart and move the question to the end. A later
  wrong submission to that same question removes another heart.
- Correct submissions resolve the question; every question must be resolved to
  complete. Progress measures unique resolved questions.
- Feedback waits for Continue. Leaving, refreshing or closing preserves committed
  attempts in local storage; feedback is restored if it has not been acknowledged.
- Zero hearts blocks graded answers. Time regeneration or heart-free Practice
  allows the saved run to continue. Practice completion restores at most one heart.
- Results retain first-answer accuracy and count mistakes independently of eventual
  correction. Repeat submission IDs/stale versions cannot apply another mutation.
- Sample rewards total 30 first-completion XP across the three required exercises:
  9, 12 and 9. The optional mixed session and interaction gallery award zero. New
  replays use the proposed 25% factor, rounded down per exercise. This simple fixture
  schedule illustrates the screens; it does not implement the phase 1 allocation
  algorithm, per-question historical claims or final approved rewards.

## Boundaries and implementation handoff

This prototype makes no learner/admin API writes and implements no authentication
or authorization. Do not mount it as a real admin workspace. It uses separate keys
under `asignx:curriculum-design-preview:v2`; no real accounts, XP or hearts change.
Correct answers are intentionally present in the client fixture for local simulation;
production grading and protected answer keys belong on the server.

Camera frames are never requested or sent. Start camera preview opens simulated
capture/permission states; its review controls can capture a correct or incorrect
sample answer. Media panels are labelled layout slots awaiting approved ASL videos
and images. Matching uses sign-video slots and meanings. Sequencing uses fingerspelling video
tiles or letter tiles arranged after watching a fingerspelled sequence. New curricula, server persistence, full type-specific admin
authoring, revision storage and migrations remain subsequent implementation work.

The learner fixture starts with the introductory material completed and four
lessons in two units. The full admin draft contains unfinished future lessons to
exercise publishing validation. Future catalog entries link to the shared course
layout sample; they do not pretend to contain fully authored courses. Guest identity
switching demonstrates wording, not real isolated-session expiry or permanent saves.

## Design and verification

Composition reference: Framed sheet, seed 990620855; existing ASignX branding,
typography, radius tokens and controls take priority over reference chrome sizes.
The lesson's saved correction queue is the product-specific interaction. Main jobs:
home: continue learning; course: choose the next lesson; lesson: study/start an
activity; player: resolve the current question; builder: edit the curriculum.

Run `npm run test:learn-preview`, `npm run build:learn-preview` and the normal
application build. Preview model checks cover repeated mistakes, zero hearts,
serialization, stale/duplicate submissions, first accuracy, completion, rewards,
Practice and repeated-letter sequence identities. Browser review covers desktop,
tablet and phone; visual inspection results should be recorded after the final
build. New shared rules remain Pending consistency review in Design-System.md.

### Initial preview verification

- Preview build and normal application build passed. The preview configuration
  replaces the shared media component's authentication import with an inert adapter,
  so it does not create or refresh a real Supabase session. No new dependencies.
- All eight preview model tests passed, including completion being saved before
  Continue. The existing full client test suite also passed; the preview checks are
  now included in that suite.
- Browser checks visited 18 views at 1440, 768 and 390 pixels (54 layout checks):
  no horizontal overflow or JavaScript exceptions. Click-through checks covered
  correction/requeue, reload, repeated heart loss, zero-heart Practice recovery,
  results/review, draft persistence, invalid/valid publishing and alternate states.
- Automated visual measurements on the built home passed with no failures or
  warnings at all three widths. Screenshots were opened and reviewed. Course-header
  inspection caught an aspect-ratio cover overlapping its title; explicit width
  constraints corrected it and the course was checked again at all three widths.
- Source lint reported no errors and three React advisory warnings about state
  updates in effects (storage failure reporting, route reset and question input
  reset). These remain cleanup work in the prototype; do not call the lint warning
  count zero. The design source scan's word `unlock` is intentional progression copy.

Visual review: the next exercise leads the home; progress counts agree with stored
completions; controls retain brand blue, shared corners and visible focus. Mobile
navigation folds; the builder outline scrolls within a bounded region and selecting
an item brings its editor into view. Media/camera simulations remain visibly labelled.
This is a preview review, not final approval of the compiled design system.

### ASL interaction revision verification

- All nine preview model tests passed, including the five interaction families,
  retained multiple choice/true-false formats, media requirements and repeated-letter
  identities. The revised preview build passed.
- Browser checks covered the gallery, all ten interaction samples and the builder
  at 1440, 768 and 390 pixels (36 layout checks), without horizontal overflow or
  JavaScript exceptions. Matching, video ordering, watched letter ordering,
  true/false grading and the builder's answer-format selection passed.
- Desktop gallery and phone player screenshots were opened and reviewed. Matching
  keeps media beside its answer selector; both ordering formats retain visible
  movement controls. Long true/false statements use body text beneath a short title.
- Lint still reports the same three prototype effect advisories and no errors.
