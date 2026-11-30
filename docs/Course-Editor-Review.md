# Course editor review — 30 November 2026

## Manage courses loading

Simultaneous identical authenticated GET requests now share an in-flight request.
Completed responses are not cached. Credentials are part of the private request
key; abortable reads keep independent lifetimes, and mutations invalidate reuse.
Backend authentication and native postgres.js handling are unchanged.

Zen's review tab showed profile and course-list requests falling from two each to
one each. One baseline course request took about 394 ms; server timing attributed
118 ms to authentication and 273 ms to application work. Nine courses were present,
so large-list pagination was not the observed bottleneck.

Heavy editor, recognition, arcade and account routes now load on demand. Initial
production JavaScript, including its imported chunks, fell from approximately
928 KB to 695 KB (269 KB to 204 KB compressed). Test Vite instances use separate
cache directories so they do not invalidate the running development server cache.

**Remaining limitation:** a fresh Zen development navigation still showed roughly
21 seconds before DOMContentLoaded. Its cause has not been isolated; these changes
do not establish that the full navigation delay is fixed. Browser request totals
before and after had different cache states and are not a controlled speed test.

## Actual browser review

Reviewed in a separate authenticated Zen tab without saving courses or lessons.
The user's original editing tab was preserved.

- Compact Write/Preview switches rendered Markdown and retained the source.
- Graphic customization began collapsed; the course preview remained visible.
  Randomize, Undo and Redo retained the other form values.
- Lesson ordering changed locally; Discard restored the original order. The
  discard handler now also clears the stale order announcement. Reorder arrows
  use a separate column alongside the lesson title.
- Add question displayed all four type choices. A multiple-choice draft was
  opened; the other types were covered by automated editor tests.
- Knowledge check remained available without a close control. Optional question
  video controls appeared on request. Removing and adding again restored the
  selected A video. Clicking the empty space along the Remove row did nothing.
- Course and lesson forms were checked at desktop width and 393-pixel mobile
  width. A separate tablet-width review and live camera grading were not performed.

Temporary drafts were discarded and temporary order changes reverted. No
production data changes or camera permission changes were made for this review.

## Design guide reconciliation

The guide now records the course-authoring consistency review, consolidates
Markdown rules in one owning section, removes overlapping pending text, and
records the inline video-link hit-area exception. Knowledge check remains always
open. Future additions still require Pending consistency review markers and a
compiled review before final adoption. Unrelated historical rules are outside
this review.

## Validation

- Client test suite passed, including request isolation, Markdown, imports,
  course forms, question video, editor save state and route smoke checks.
- Production build passed with deferred route chunks.
- Lint completed with seven existing warnings; no new lint errors.
- Git diff whitespace check passed.

No backend or database schema files changed in this work.
