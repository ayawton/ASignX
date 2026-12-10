# ASignX design system

## Exercise reward celebration sequence

Status: Pending consistency review | Added: 9 December 2026
Source: Xian's explicit badge-first order and all-centered correction
Supersedes: regular badge toasts and XP-first completion celebrations elsewhere
in this guide. All newly earned badges use centered animated dialogs, one at a
time; lower tiers retain restrained effects and higher tiers retain stronger
effects. Show the server-awarded exercise XP animation after the badges. Trigger
from confirmed completion after final feedback is acknowledged. No new badges
means XP directly; no rewards means no dialog. Deduplicate completed runs within
the learner session, including refresh and retry, with identity-scoped storage.
Preserve reduced motion, replay XP rules and guest isolation. Guest sessions retain
their existing temporary XP behavior; permanent profile badges require registered
learner eligibility under the existing server rules.

## Reset and check action pairing

Status: Pending consistency review | Added: 9 December 2026
Editing order revised: 9 December 2026 | Source: Xian's explicit correction.
When Backspace is available, place the Reset/Clear icon at the far left, then a
matching square Backspace icon (Delete), then the flexible Check answer button.
Both icon buttons retain accessible names, tooltips and existing disabled states.
This supersedes the text Backspace button preceding Reset/Clear.
Revised: 9 December 2026 | Source: Xian's placement-message cleanup.
Keep placement announcements visually hidden for screen readers; they must not
reserve a message row or blank space below the reset/check controls. Remove the
aligned exercise's bottom margin. Validation errors remain visible when needed.
Source: Xian's request for consistent compact reset controls
Scope: aligned sign/letter exercises and camera answer controls
Supersedes: standalone text Reset below the bank and full-width camera Reset/Clear.
Place a 48px square squircle reset-icon button beside the flexible Check answer
button in the same row. Use RotateCcw, an accessible Reset answer or Clear spelling
name and a tooltip. Preserve disabled states, editing behavior and shared control
radius; independent buttons keep their own geometry under Nested card geometry.

## Exercise progress toolbar and nested geometry alignment

Status: Pending consistency review | Added: 9 December 2026
Source: Xian's approved return/progress/hearts sample and geometry reminder
Scope: connected curriculum exercise toolbar, media choices, sign slots and spelling tiles
Supersedes: separate text Return to course button above the progress bar;
inner exercise surfaces reusing the outer radius without applying the inset formula.
Extends: Nested card geometry and the focused exercise player.

Use one row: a 44px squircle return-arrow control, flexible slim progress bar, and
exactly three heart outlines. Give the icon control an accessible Return to course
name and tooltip. Fill remaining hearts coral red; lost hearts have a matching
outline and white fill. Use the server-confirmed balance, update after submissions,
Practice heart events, periodic refresh and returning to the visible tab. Never
invent a balance during loading; use shared Skeleton primitives. Keep the row
usable on phones, with smaller hearts and spacing before shrinking touch targets.
Keep flat fills, shared typography/tokens, no mockup gradients or extra shadows.

Preserve the chosen outer radius and compute each directly inset inner radius as
max(outer - actual padding - parent border width, outer / 2), using the shared
--nested-* variables. For a 12px outer choice, 12px padding and 1px border, media
corners are 6px. A 12px sign slot with 8px padding and 1px border gives its answer
tile 6px corners. A 12px spelling surface with 14px padding and no border gives
its letter tiles 6px corners. Flush video edges remain clipped by their parent;
independent return/playback controls and the slim progress track retain their own
geometry. This implements the existing formula, not a replacement formula.
Compiled visual consistency review remains pending.

## Focused camera exercise targets and answer editing

Status: Pending consistency review | Added: 9 December 2026
Source: Xian's approved signing/fingerspelling sample and implementation request
Scope: connected curriculum camera and fingerspelling questions
Supersedes: duplicate question prompt above camera targets, Capture answer followed
by a separate Check answer, and the former compact inline target heading.
Extends: focused player, native server evidence and camera recovery rules.

Layout revised: 9 December 2026 | Source: Xian's request for a compact comparison.
Supersedes: recognized output below the camera and the separate full-width target.
Place target and recognized result side by side above the camera, with matching
label and value sizing. For fingerspelling use the target word beside accumulated
letter tiles. Keep Reset/Clear, Backspace where applicable, and Check answer below
the camera. Use the shared navy typography and a contained live camera preview up
to 480px wide at 4:3. Wrap long words and letter tiles inside their columns on phones.
Empty slots never reveal unrecognized letters.
Preview orientation revised: 9 December 2026 | Source: Xian's inverted-camera report.
Status: Pending consistency review. Mirror only the live preview horizontally,
matching the existing ASignLive and lesson cameras. Keep labels and buttons upright
and unmirrored; preserve the native frame orientation sent for server recognition.
This supersedes the focused camera preview's unmirrored display.
Signing offers Reset and Check answer. Fingerspelling offers Backspace, Clear and
Check answer; Backspace removes the final observed letter and Clear removes all.
Check answer obtains trusted evidence and submits in one action; camera frames
never grade or submit automatically. Disable fingerspelling checking until the
observed length matches the target length, without filtering out wrong letters.
Submission ownership revised: 9 December 2026 | Source: Xian's duplicate-button report.
Status: Pending consistency review. Each question component owns its submission
control. The lesson page does not render a second Check answer below it. Camera
questions have exactly one Check answer beside Reset or below spelling edits;
matching and sequencing retain their own Check answer control.

Editing updates server observations, rejects stale in-flight frame results and
requires a hand release before adding more letters or signs. Retain repeated-letter
release rules, bounded recovery, permission/start/stop/retry, privacy text, pending
answer retries, heart rules, Return to course and the progress bar. Reflow controls
and letter tiles on phones without overflow. This approval does not finalize the
compiled visual consistency review.

## Exercise sign media sizing and alignment

Status: Pending consistency review | Added: 9 December 2026 | Revised: 9 December 2026
Source: Xian's sign ordering feedback and approved square exercise frames
Scope: learner exercise question media, choices, matching and aligned sign ordering
Supersedes: smaller sign ordering tiles, inconsistent placement and 16:9 / 4:3
exercise video frames; the shared non-exercise video aspect ratio remains unchanged

Use readable sign ordering media in both the reference row and the answer bank,
with a responsive scrollable sequence on narrow screens. Center each image and
video horizontally and vertically within its reserved frame, including loading
previews. Keep the full hand shape visible with contain sizing. This extends the
Center sign media rule to all exercise question types. For the Move up / Move down
sequencing question, let each video fill the available row width and place the
controls beside it on wide screens or below it on narrow screens; the former
compact flex rows are superseded.
Use square reserved frames for exercise question videos, answer choices, matching,
aligned ordering and Move up / Move down sequencing. Center the complete video
inside the frame with contain sizing; do not crop or stretch signing footage.
Use the same frame for loading previews and limit the square's width according
to the question layout, with full available width on narrow screens.

## Camera recognition recovery feedback

Status: Pending consistency review | Added: 9 December 2026
Source: Xian's report of intermittent fingerspelling unavailability
Scope: ASignLearn camera answers and ASignLive recognition status
Supersedes: terminal unavailable/error feedback for an isolated frame failure

Show bounded automatic recovery as an inline status while the camera remains
open. Reserve the existing error and manual-retry treatment for failures that
exhaust the retry budget or require user action. Clear the displayed candidate
when a replacement exercise session has no observations; never present stale
spelling as a capturable answer. Keep completed captured evidence ready for
checking under its existing expiry rule. Reuse the existing camera layout and
controls; recovery does not change grading or signing thresholds.

## Center sign media

Status: Pending consistency review | Added: 3 December 2026
Source: user-requested centering of sign photos and videos
Scope: shared sign demonstrations, image guides, course previews and exercise media

Center media horizontally and vertically within its reserved container. Use
object-fit: contain and object-position: 50% 50% to keep the full signing frame
visible, with neutral space when the source and container proportions differ.
Apply the same alignment to blurred previews so loading does not shift the sign.

## Combined ASignLearn welcome

Status: Pending consistency review | Added: 3 December 2026
Source: user-approved clean ASignLearn dashboard sample
Scope: learner and guest ASignLearn landing page

Combine the page welcome and course invitation into one compact section. Use one
H1, Ready to learn a new sign?, followed by the real featured course title, saved
lesson progress for enrolled learners, and one Start, Continue or Review action.
Use a published lesson video beside the copy when available; stack it below on
mobile. Retain the existing course cards and enrollment controls underneath.
Empty, loading and error states still have one main heading and shared skeletons.
No decorative labels or bottom mode-card row. This supersedes the separate page
welcome and invitation headings in the earlier Friendly Journey landing layout.

## Remove decorative heading labels throughout the system

Status: Pending consistency review | Added: 3 December 2026
Source: explicit user request for less visual clutter
Scope: public pages, authentication, sample lessons and workspace pages

Start headings directly without decorative text-label pills or eyebrow copy.
This extends and supersedes the ASignLearn-only rule below. Retain meaningful
status information, form labels and interactive controls. Remove the bottom
Learning modules / Practice / Sign Strike card row from the ASignLearn landing
page; workspace navigation still provides those destinations. This supersedes
the earlier decision to repeat practice-mode cards below the course catalog.

## ASignLearn heading labels

Status: Pending consistency review | Added: 3 December 2026
Source: user-requested removal of decorative pill text above headings
Scope: ASignLearn landing page heading and learning invitation

Begin these sections directly with their heading. Omit the decorative labels
Your learning studio, Your next step and Your journey starts here. Keep the
available courses section intact. This supersedes the earlier invitation eyebrow
labels; meaningful lesson states such as Up next remain on the course path.

## Friendly Journey learning path

Status: Pending consistency review | Added: 3 December 2026
Source: user-selected Friendly Journey concept and approved development plan
Scope: learner and guest ASignLearn landing page, course path and exercise media

Use the user-approved 9 December exercise-path mockup: each published exercise
is a stepping stone, with its title beside the circle. Show completed, available,
Up next and locked states from exercise progress. Combine the unit and lesson
titles in each section heading with a notebook-icon Explore material button.
Material opens in an optional dialog with shared skeletons and does not gate
exercise access. Reading-only lessons have a material heading and no stone.
Use one continuous measured connector across lessons and units; recalculate it
when selection or viewport size changes. Exercise actions enter that specific
exercise directly. Show actual exercise completion counts above the path.
This supersedes lesson stones, mandatory material completion before later
exercises, and per-unit disconnected paths. Preserve earlier required-exercise
prerequisites, permanent unlocks, recorded awards and guest isolation.
Keep the existing workspace, shared tokens, keyboard focus and reduced motion.

Revision: 9 December 2026 | Source: Xian's approved course-path image and plan
Status: Pending consistency review
Overlap review: extends Friendly Journey and optional lesson-material access;
replaces the lesson-stone and material-prerequisite guidance in this section.

The ASignLearn landing page leads with the next enrolled course, or an available
course invitation. Guest progress is explicitly temporary. Existing course lists
and practice modes remain reachable. This supersedes the flat course lesson-row
presentation, while retaining the published hierarchy and progress calculations.

Matching and sequencing videos use dedicated readable media rows, with stacked
controls on mobile, rather than compact navigation thumbnails. Stable camera
recognition must not disappear on the next empty frame. Captured answers remain
ready for checking until retried or their server evidence expires; recognition
does not itself mark an answer correct. Server grading remains authoritative.

## Draft course publication review

Status: Pending consistency review | Added: 3 December 2026 | Revised: 9 December 2026
Source: user-approved bulk course publication; Xian's report of repeated camera warnings
Scope: administrator course editor
Supersedes: one identical camera verification issue per exercise

Offer Publish course and contents for new draft courses. Use an inline review
panel with real unit, lesson, exercise and question counts, shared loading
skeletons, actionable validation issues, and explicit Confirm publication and
Cancel actions. Revalidate the reviewed content before one atomic publication.
Group course-wide recognition failures into one clear issue with the affected
exercise count. Distinguish unsupported model labels from a disconnected service;
keep specific exercise issues for problems that can be fixed in that exercise.
Render course-wide status as text; use navigation buttons only for issues that
have an editor destination.
Disable publication while local edits are unsaved. Keep individual publication
for later updates and archive restoration: the current unpublished flag does not
distinguish archived descendants from drafts. This supplements, rather than
replaces, the individual lifecycle controls below. Reuse existing button and
panel styles; successful publication uses the universal success toast.

## Relational course editor activation

Status: Pending consistency review | Added: 2 December 2026
Source: user-approved direct hierarchy, protected attempts and permanent unlocks
Scope: connected course editor and learner course/lesson screens

Manage course content opens the unit/lesson/exercise editor directly. Reuse the
existing workspace shell, course form, shared selectors, Markdown editor, lesson
sign picker and skeletons. Course, unit, lesson and exercise publication are
explicit. Questions keep stable IDs when reordered; edits save a new revision.
Unit-title, material and question edits block navigation until saved or discarded.
Keep 24px separation between large editor panels and use the existing form/action
spacing inside them. This replaces the separate preview-only editor entry point
and supersedes the intermediate curriculum-image uploader: image authoring is
deferred to the sign-library update. No fabricated content fills an empty course.

Completion notifications use the confirmed exercise continuation response. Regular
badge tiers keep their toast treatment; tiers 6–10 and secret badges use the major
celebration treatment. This resolves the earlier compiled-guide discrepancy that
centered every badge associated with a completed run. Existing login/logout toast
exceptions remain unchanged.

## Published unit navigation

Status: Pending consistency review | Added: 2 December 2026
Source: approved course → unit → lesson hierarchy; implementation alignment
Scope: connected learner course view behind the curriculum player flag

Group published lessons under their published unit titles in saved unit/lesson
order. Reuse the workspace shell, course cover, progress panel, lesson rows and
shared loading skeletons. Show current published lesson coverage; retain historical
awards separately. Empty courses and units explain that content is awaiting
publication, without fabricated progress or a start action without a destination.
This replaces the flat lesson outline only in the new curriculum course view.

### Curriculum entry-screen progress

Status: Pending consistency review | Added: 2 December 2026
Source: user-approved continuation of dashboard/catalog alignment
Scope: authenticated ASignLearn dashboard and catalog behind the player flag

Use the same current published-coverage calculation as the course page. Published
unit and lesson counts exclude archived parents and draft content. Empty courses
offer View course rather than Start; no empty course is completed. Label permanent
lesson-completion history separately from current course coverage, preserving earned
XP and achievements. Reuse course cards, workspace navigation and shared skeletons.
This supersedes legacy lesson-progress counts for current course cards in this mode.

For enrolled-course rows at phone widths up to 450px, keep the 88px cover in the
first column and put the title/progress and action in successive rows of the
second column. Keep the action target at least 44px high. This replaces the
wrapping flex row that squeezed course titles beside the action.

This is the implementation reference for future ASignX interface work. Keep these
decisions consistent across new screens. Extend shared components before creating
a competing visual style. The user approved the blue-and-white achievement gallery
direction on 27 November 2026.

## Foundations

### Compiled guide review — 30 November 2026

Reviewer: Codex | Scope: documentation consistency and selected owning components
Outcome: consolidated duplicate guidance, corrected stale prompt and recipe-count
wording, and clarified rules whose scopes differ. This was a source review, not a
live visual review; existing Pending consistency review markers remain in force.
The implementation differences below remain open and are not approved exceptions.

- `client/src/components/AchievementNotice.jsx` centers every unlock associated
  with a completed lesson run. Achievement unlock celebrations below reserves the
  centered treatment for tiers 6–10 and secret achievements; tiers 1–5 use toasts.
  Reconcile the component with that rule before marking its visual review complete.
- The same component's toast uses a center dot between the unlock label and tier.
  Information separators requires a spaced vertical bar. This source difference
  still needs a component change.

### Admin course collection and deletion

Status: Pending consistency review | Added: 30 November 2026
Source: user-approved ASignX samples and subsequent placement/radius corrections
Scope: shared CourseCard, AdminCourses, Badge Inspector and AppDialog

In course collection cards, status belongs at the upper right above the full-width title. Keep View content or
Manage content at the lower left. Group Edit then Delete at the lower right with
an 8px gap and 44px squircle icon targets. Reuse the neutral edit styling and
`danger-icon-button` for Delete; include accessible names and tooltips. This
supersedes the former title-row Edit and footer status placements.

Manage courses uses `auto-fit` columns with a 360px preferred minimum, shrinking
to the available width on phones. Do not reserve empty grid columns. Status gets
its own upper-right row so long titles retain the full card width. Show a four-line
description preview in this admin collection; preserve the complete saved Markdown
and its rendering in detail/edit views. This supersedes the 300px auto-fill grid
and the status/title competition for the same line. It does not change learner
course cards or the course graphic preview.

Badge Inspector keeps Edit badge and the shared Delete icon together below its
details. Published, archived and previously used content can be deleted by admins.
Use AppDialog with Cancel first, the record name, the permanent effect, and a red
Delete course/achievement action. Disable duplicate submission and cancellation
while deleting; keep errors and the record visible on failure. Remove a record
from the displayed list only after server success, announce the outcome, and
move focus to the page heading if the original trigger was removed.

### Nested card geometry

Status: Pending consistency review | Added: 30 November 2026
Source: user-approved inset/radius relationship
Scope: inset course, graphic choice, question, outline and form cards

Choose the outside radius first. The active formula is now
**inner radius = max(outside radius - padding - border width, outside radius / 2)**.
Use the actual inset and parent border width. Do not enlarge an outside radius
to accommodate a preferred inside radius. Keep the variables shared:
`--nested-outer-radius`, `--nested-inset`, `--nested-border` and derived
`--nested-inner-radius`. Course cards retain 32px outside, 20px padding and 1px
border, giving 16px inside; graphic choices retain 20px outside, 12px padding
and 1px border, giving 10px inside. Independent controls and circular artwork
retain their own geometry.

Status: Pending consistency review | Revised: 7 December 2026
Source: Xian's explicit outer-first formula and half-radius minimum
Supersedes: outside = padding + inside, and the zero-minimum inset formula below.

**Pending consistency review — 30 November 2026**
Source: user's correction that the course editor outer corners are too curved
Scope: course lesson form and outline workspace panels
These large workspace panels use `--radius-panel` (20px). Do not accumulate
padding across descendant layers to calculate a workspace's radius. This replaces
the previous 36px outline radius and lesson-form calculation (52px at the default
24px padding). The inset formula applies to directly nested visual cards, not
every container that happens to contain another card. Preserve content padding.

**Pending consistency review — 30 November 2026**
Source: user's exercise-editor screenshot and outer-first radius correction
Scope: exercise question cards and their collapsed/expanded headers
Choose the question card's outer radius first: `--radius-control` (12px), replacing
the previous 16px + 12px = 28px calculation. Its flush header matches the parent's
12px top corners; a collapsed header matches all four corners. Preserve body
padding and independent control radii. For directly inset decorative surfaces,
derive **inner radius = max(outer radius - padding - border width, outer radius / 2)**; do not enlarge the outer
card to accommodate an inner radius. Flush surfaces have no inset to subtract.

Both the collection/deletion and nested-geometry rules remain pending until a
compiled visual consistency review. Source, build and automated tests alone do
not finalize them.

### Design rule changes and consistency review

Status: Active process | Added: 30 November 2026 | Revised: 9 December 2026
Source: Xian's instructions on recording design decisions and checking overlaps
Supersedes: adding a pending rule before checking for an existing owning rule

Before deciding or implementing any interface design change, search this guide
for rules covering the same component, behavior, layout or shared token. Compare
their scopes and any superseding decisions. If an established rule already covers
the request, apply that rule and record any new implementation detail in its
owning section only when it is a reusable design decision. If the request adds a
new decision, record it here before or alongside implementation. If rules overlap,
decide explicitly whether to keep the established rule, extend it, or supersede
it based on the user's latest direction and the affected scope. Name the owning
rule and the superseded wording; avoid parallel rules with ambiguous authority.
Every design decision made from now on must be represented in this guide.

Mark every newly added or revised shared design rule **Pending consistency review**.
Record its date, author/source when known (do not invent attribution), affected
sections/components, and which earlier rules it revises or replaces. This applies
to contributions from other people and agents as well as the current editor.
Existing unmarked rules predate this process; they are not automatically finalized
or automatically invalidated.

Pending rules may be appended and used throughout the system immediately. The
marker tracks a required later review; it is not a gate that blocks implementation.
After contributions are compiled, review the combined guide and affected screens
for consistency, duplicated rules, contradictions and overlapping responsibilities.
Merge duplicate guidance, reconcile conflicts, identify superseded wording, and
then record **Reviewed** with the reviewer, date and outcome. Do not claim a final
review happened merely because a rule was implemented or automated tests passed.
For conflicting pending rules, preserve the user's latest explicit decision and
record the unresolved conflict until it is reconciled.

### Course authoring consistency review — 30 November 2026

Status: Reviewed | Reviewer: Codex | Date: 30 November 2026
Source: user-approved samples and subsequent user corrections
Scope: the five course-authoring refinements and overlapping shared rules

Consolidated the pending additions into their owning sections below. Markdown
authoring owns Write/Preview; Course graphic disclosure and history owns designer
visibility; Course content editor owns ordering and optional question media;
Question headers and dropdown indicators owns the always-open Knowledge check.
Superseded the initially expanded designer, manually entered order, collapsible
Knowledge check, separate Markdown buttons, and outlined video-removal detour.
The final video action remains a text link with text-sized hit bounds. Its exception
to the general 44px touch-target rule is explicit under Course content editor.
Future additions still need Pending consistency review markers. This review does
not automatically finalize unrelated historical or future changes.

### Markdown authoring

Status: Reviewed | Reviewer: Codex | Date: 30 November 2026
Source: approved editor sample and supplied GitHub segmented-control reference
Scope: MarkdownEditor for course Description and Written lesson material

Use one compact segmented Write/Preview control with a single outer border, a
neutral filled selected segment, pressed-state semantics and visible keyboard
focus. Reuse ASignX tokens and squircles; use 44px targets on coarse pointers.
Preserve unsaved Markdown source across mode changes and render previews with the
shared safe MarkdownContent component. Validation exposes the source field before
focusing it. Plain text remains valid. Raw HTML, images and unsafe link protocols
are not rendered.

#### Safe content rendering

**Pending consistency review — 30 November 2026; source: user-reported editor defects.**
Keep required asterisks inline with their label using the shared `field-label`
wrapper. Document content and editor previews start at normal body weight;
Markdown emphasis and headings supply their own weight. Do not inherit a field
label's semibold weight into the entire description preview.

Status: Pending consistency review | Added: 30 November 2026
Source: user request for safe, consistent formatting across learning content
Scope: shared MarkdownContent and MarkdownEditor across content surfaces
Supersedes: the earlier plain-text prompt/answer restriction

Use the shared renderer in
learner lessons, practice, previews, sign guidance and achievement descriptions.
Document content supports headings, emphasis, lists, code and safe links. Question
prompts support emphasis and short lists with no links. Answer labels support
inline emphasis/code only: no links, headings or block elements inside controls.
Titles, sign labels, targets and navigation remain plain text. The Reviewed status
of the original editor-control rule does not finalize this broader extension.

Reuse MarkdownEditor for sign meanings/instructions, achievement descriptions and
question text; answer inputs accept inline syntax and use the shared question
preview. Apply the same renderer variant to author previews, import previews and
learner content. Never render stored content with dangerouslySetInnerHTML or add
raw-HTML Markdown plugins. Keep explicit element allowlists, discard attacker
attributes, and permit only http/https/mailto or relative document links. Block
protocol-relative links, control characters and backslashes. Embedded media stays
in the existing validated sign/video components. Server content-size validation
and admin authorization remain required; formatting does not change grading IDs.

### Universal success toast

Status: Pending consistency review | Added: 1 December 2026
Source: user-approved success-toast sample and request to continue development
Scope: SuccessToastHost and temporary success notices across course/sign/achievement
administration, importing, enrollment and profile updates
Supersedes: page-local temporary success banners for these actions

Revision: 1 December 2026 | Source: user-approved option B with countdown bar.
Status: Pending consistency review. Supersedes the original white surface and
bottom-right placement.

Refinement: 1 December 2026 | Source: user request for a softer border and dark
green close-button hover. Status: Pending consistency review. Supersedes the
strong green outline and neutral close-button hover. Use independent border and
icon tokens. The close button keeps a 44px border-box squircle target with the
shared control radius, an accessible name and visible keyboard focus. Its resting
icon is dark green (#166534); hover uses a soft green fill (#d8efdf) with the
dark green icon. Keep the countdown green unchanged.

Refinement: 1 December 2026 | Source: user correction that hover was too dark.
Status: Pending consistency review. Supersedes the dark green hover fill and
white icon; use the softer green hover fill with a dark green X instead.

Use one root SuccessToastHost and showSuccessToast helper. Show a compact pale
green surface (#f0fdf4), soft green border (#b8dec5), green check (#16803d), normal-weight navy message
and 44px dismiss control. Keep the shared 12px control radius. Center the stack
16px from the viewport top (12px on phones), plus the safe-area inset, with
16px minimum side insets on
phones and safe-area clearance. Do not shift page content or move focus.
A 4px green countdown bar sits flush inside the bottom edge, clipped to the card;
it shrinks over the same five seconds as dismissal. Pause both countdown
and expiration only while keyboard-focused; pointer hover does not pause or reset
the five-second timeout or the bar. Reduced motion uses discrete
one-second bar steps. No entrance animation. Announce additions politely, coalesce
identical messages, retain at most three notices, and preserve them on navigation.

Refinement: 1 December 2026 | Source: user request to continue dismissal on hover.
Status: Pending consistency review. Supersedes hover-to-pause; retain keyboard
focus pause so the dismiss control remains available during keyboard interaction.

Notify only after the operation succeeds. Keep validation/errors, persistent
account-confirmation instructions, Saved/Unsaved indicators, learning feedback
and achievement unlock celebrations in their existing dedicated presentations.

Refinement: 1 December 2026 | Source: user request for placement near the screen top.
Status: Pending consistency review. Supersedes positioning below the header;
anchor to the viewport top independently of header height.

### Feedback scope and account actions

Status: Pending consistency review | Added: 1 December 2026
Source: user approval of workspace dialogs and account-action exceptions
Scope: global feedback hosts, authentication pages and logout
Supersedes: workspace-only success-toast placement/scope interpretations

Keep one root success-toast host so notifications survive navigation, including
login to the workspace. Temporary successful login,
registration submission, password-reset request/update, confirmation-email resend
use the same toast. Only notify after a successful response; do not
claim an email address exists or that delivery is guaranteed. Session restoration
and passive redirects do not produce login toasts. Keep confirmation/reset email
instructions and the email-confirmed Continue page persistent; these are next-step
instructions rather than duplicate temporary banners.

Refinement: 1 December 2026 | Source: user request to remove logout success messages.
Status: Pending consistency review. Supersedes success toasts for logout and guest
session ending. Successful logout redirects without a success notification; logout
failures retain the account error dialog.

Refinement: 1 December 2026 | Source: user request for silent login and logout.
Status: Pending consistency review. Supersedes the earlier login success toast;
login and logout use redirects as their success feedback. Account-action errors
retain their dialogs and inline messages.

Shared error popups mount only on /dashboard and its child routes, account routes
(/login, /register, /forgot-password, /reset-password, /auth/callback and /guest),
and the protected /profile and /progress legacy routes. Other public pages keep
inline failures without shared popup interception of form validation. Leaving a
route unmounts its error session and clears its dialog. Admin confirmations and
content previews remain owned by their workspace screens; they do not mount on
public marketing pages. This scope is presentation, not an authorization boundary.

### Universal error dialog

Use `ErrorDialog` through the single root `ErrorDialogHost` for form validation,
API failures and authentication action failures. `showErrorDialog` supplies the
message, optional field errors and an explicit safe retry callback. Keep existing
inline errors and unsaved inputs; the dialog supplements them. Validation appears
only after a submit attempt, never during typing, and Review errors closes the
dialog then focuses the first invalid field. Open affected question/design
sections before review. Error dialogs use an alert icon, 480px maximum width,
white squircle surface, shared modal backdrop and right-aligned Close/recovery
buttons. Use a 44px outlined error icon for clear visual emphasis. Red identifies
the error; recovery actions remain blue.

Use native modal focus containment and Escape dismissal. Restore prior focus on
Close; Review errors moves focus after modal cleanup. Coalesce parallel failures
into one dialog and clear it on navigation. Never automatically replay a failed
write: an interrupted response may already have saved data. Only show Try again
when an explicit callback safely recovers the action. Local ongoing camera/media
feedback retains its inline retry controls to avoid repeated interrupting dialogs.
This component is separate from confirmation dialogs and content previews, while
reusing their modal foundation, typography, spacing and button styles.

### Lesson signs

Reuse `SignPicker` in multi-select mode for Add signs. Keep its search, anchored
popover, keyboard hints, selected checks, per-sign preview toggles and focus
behavior. Selection updates the lesson draft and keeps the picker open; Done
closes it. Show the selected count and enforce the existing 50-sign limit.
Missing video disables preview only, not selection of a published sign.

Show linked signs once, in compact rows with gloss, meaning, question usage count,
No video/Unavailable metadata and shared preview, Up/Down and remove icon
actions. Reorder arrows use neutral row-action styling, disabled at the first
and last positions respectively. Reordering changes the draft learner order only.
Lesson-sign action order is Up, Down, Preview video, Remove, in both visual and
keyboard order. On small screens, place sign details above the action row.
Count each question once even if it references the sign more than once.
Retain learner order, read-only previews, saved-lesson collapsed defaults and
new-lesson expanded defaults. Saved links require confirmation before removal;
camera-target removal identifies affected questions and requires choosing a valid
replacement before Save. Changes apply only on Save lesson, without deleting the
library sign or altering unrelated question media. No database migration needed.

### CSS ownership and loading

`client/src/design-system.css` is the single owner of reusable visual rules:
theme/shape/spacing tokens, base typography, buttons and text links, back links,
panel surfaces, form controls and labels, validation, sliders, pagination, shared
editor width and sticky form footer actions, fades and scroll cues. Import it once
in `main.jsx`, after App's page styles. The former `shape-tokens.css` and
`form-states.css` have been merged into this file and removed.

Base rules use the `design-system` CSS cascade layer. Unlayered page styles may
compose layouts and deliberate local variants without escalating specificity.
The shared input/select/slider state rules remain unlayered at the end of the
file to keep focus, hover, invalid and disabled feedback consistent. Keep new
reusable component styles in this file; remove replaced rules from their former
owners instead of adding another competing override.

Page CSS still owns page composition, responsive column proportions, sticky
placement, content-specific states and banner/badge artwork. Existing classes
such as `btn`, `admin-form`, `import-card-footer` and `badge-pagination` remain
supported and now get their shared styling here. `editor-workspace` applies the
shared width; tune `--editor-max-width` (currently 1300px) and `--editor-gap` here.
Preserve intentional circular artwork and native slider/keyboard behavior.

Tokens and reusable visual rules live in `client/src/design-system.css`. Use their variables instead of introducing
slightly different colors for each screen.

| Role | Token | Value |
| --- | --- | --- |
| Main text | `--ink` | `#18294c` |
| Supporting text | `--text` | `#5d6b82` |
| Muted text | `--muted` | `#67768e` |
| Borders | `--line` | `#e0e7f0` |
| Main surface | `--paper` | `#ffffff` |
| Pale blue surface | `--cream` | `#f4f8ff` |
| Primary action | `--accent` | `#2962f5` |
| Primary hover | `--accent-dark` | `#1647cb` |
| Reward highlight | `--amber` | `#ffe66d` |

Use the canonical typography tokens in `client/src/design-system.css`. Outfit is
the heading family; DM Sans is the body/control family. Keep existing logo assets.

| Role | Token | Size | Weight / line height |
| --- | --- | --- | --- |
| Public hero headline | `--type-display` | Responsive 36-64px | 600 / 1.1 |
| Page title (h1) | `--type-page` | Responsive 26-32px | 600 / 1.25 |
| Section heading (h2) | `--type-section` | 24px | 600 / 1.25 |
| Card heading (h3) | `--type-card` | 20px | 600 / 1.25 |
| Subsection heading (h4) | `--type-subsection` | 18px | 600 / 1.25 |
| Body copy | `--type-body` | 15px | 400 / 1.6 |
| Labels, controls, question headers | `--type-control` | 14px | Labels/buttons 600, values 400 / 1.5 |
| Help and validation text | `--type-help` | 13px | 400 / 1.5 |
| Metadata, status labels, compact tags | `--type-meta` | 12px | 400-500 / 1.5 |

Question numbers use 700 at the control size. Knowledge check/Lesson signs use
the subsection role; counts use help text. Small question-preview titles use
the card role. Tags and keyboard hints must not shrink below 12px. Primary text
uses `--ink`, secondary text `--text`, tertiary information `--muted`; preserve
semantic error/status colors. Check contrast on the actual surface.

Canonical unlayered role rules override legacy page typography. New components
must use these tokens instead of new arbitrary sizes/weights. Preserve intentional
display typography on public heroes and custom course-cover, SVG badge artwork,
game scores and other visualizations; they are not ordinary interface headings.
Do not change spacing/layout or use heading elements solely to enlarge text.

### Question headers and dropdown indicators

Add question opens and focuses the new question card, bringing it into view with
normal browser focus scrolling. Only the newly added card receives this focus;
editing or moving existing questions must not retrigger it. Preserve existing
question validation errors when adding another question.

Questions show the status indicator, then neutral Up/Down icon actions, followed by Preview and Delete. Match the
44px squircle geometry and subtle 1px borders of row actions; disable Up at the
first position and Down at the last. Hide mutation actions in read-only lessons.
Reorder in the draft only, retaining stable question identity (including new
questions), type-specific input caches, validation errors and collapsed states.
Restore focus to the moved card without scrolling and announce its new position
to screen readers. Unsaved editor identities must not appear in JSON payloads.
Save lesson persists the array order through existing exercise sort positions;
answer-choice randomization is independent. No database migration is required.
On narrow phones, let the heading occupy its own line with actions aligned right.

After question validation has shown errors, revalidate that question on edits.
Any remaining error within a question gives its whole card a red border; focused
invalid cards use the existing 2px outline in `--danger` instead of blue. Keep
the red border when collapsed or hovered and preserve field-specific messages.
Return to normal card styling only after all that question's errors are resolved.
Correcting one choice must not clear errors on other choices or question fields.
Keep still-invalid fields marked until corrected; recheck choice dependencies and
indices after adding/removing choices. Preserve errors on other questions.

Question headers use 4px padding on all sides so 44px action buttons have equal
top, bottom and right insets. The disclosure trigger has a 44px minimum height
and 8px vertical / 12px horizontal padding, retaining the 52px compact row and
16px total left inset on desktop. Do not add separate trailing action padding.

Question cards stay flat with no shadow in collapsed or expanded states. Use
their border, neutral expanded header and focus outline for separation.

Regular buttons and icon actions scale to 97% while pressed and return on release
with a 100ms transition. Use CSS `scale` so layout and existing transforms remain
unchanged. Exclude dropdown triggers/options and disclosure/navigation toggles
with `aria-expanded`, disabled controls and `aria-disabled` actions. Enable this
motion only when `prefers-reduced-motion: no-preference` matches. Shared CSS owns
this feedback; do not add separate page-specific press animations.

Focusing Delete question must not highlight the owning card. Suppress the card
cue while its delete confirmation is open as well; preserve the delete button's
own keyboard focus indicator. Other question controls retain the normal card cue.

Highlight the entire question card with the accent border and a 2px outline
(2px offset) while any descendant has focus, using `:focus-within`. Collapsed
question headers stay white when idle. Expanded headers default to light gray
(`--surface-neutral`). Focusing within a question makes its header pale blue
(`--cream`), whether expanded or collapsed. Errors override those states with a
pale red header (`--action-danger-bg`), retaining the red card border and outline.
The answer-type tag follows the card state with a darker tint: neutral #e5e7eb,
focused `--action-preview-hover-bg` with blue text, invalid
`--action-danger-hover-bg` with red text. Errors take priority over focus.
While question errors remain, replace its save indicator with a red Has errors
status and alert icon. Once valid, restore the actual Saved/Unsaved changes/Not
saved yet status and its existing semantic colors; do not imply an automatic save.
Invalid question headers also use red text for Question #, its disclosure chevron
and summary. Hide the header's Preview question action while any question error
remains; restore it once valid. Keep Delete available and field messages visible.
Preserve Delete question's focus-cue suppression. Use no
bottom divider and keep 12px spacing before form fields. Keep header text at full
opacity with bold question numbers. Keep the body white and
preserve the shared pale blue Preview and pale red Delete button fills.
On hover-capable devices, strengthen the unfocused card border with
`--field-border-hover`; focus retains the stronger accent outline. Keep header
height compact and make the question number bold. Include fields, actions and open descendant dropdown menus;
clear the highlight when focus leaves. Preserve individual field focus/error
feedback and card dimensions; this is a focus cue, not an unsaved-state marker.
Question cards have `tabIndex=-1` so clicking their empty space can focus the
card without adding a redundant Tab stop. Do not intercept clicks on labels,
fields, media, dropdown menus or action controls. Focus the card with
`preventScroll` to keep the editor's scroll position stable.
Keyboard Tab reaches the question disclosure first. Show its focus on the whole
card instead of drawing a second outline around the left toggle. Keep the native
button's Enter/Space expansion behavior and `aria-expanded`/`aria-controls`;
subsequent Tab presses reach Preview/Delete and expanded form controls normally.
Only suppress the toggle's inner outline; preserve other controls' focus cues.
After removing a choice, or adding the sixth choice which disables Add choice,
restore focus to the owning question card after the update. Confirmed saved-choice
deletions restore focus after the confirmation closes; cancellation keeps its
normal dialog focus restoration. Layout shifts must not clear the question cue.

Knowledge check is always open. Use a static heading with the question count,
without a section chevron or toggle. Individual saved questions start collapsed;
new questions start expanded. Keep Add question available in the open section.
Preserve the former section heading's 52px minimum height and 8px vertical
padding; removing the toggle must not remove its spacing within the card.

Question headers use a neutral squircle tag beside the question number, with an
outline icon and answer-type label: ListChecks for Multiple choice, CircleCheck
for True / false, Camera for Sign with camera, SpellCheck for Fingerspell a word.
Keep the question number, small type tag and truncated summary on one compact
line. Use 14px type icons and 20px-high tags. Below 900px, show the type icon only,
retaining its accessible name and tooltip. Tags remain visible when collapsed or
expanded and follow the current draft. Keep Saved,
Preview and Delete aligned on the right and preserve full-row hover/focus.

Custom dropdown arrows point right when closed and down when open. Use the actual
open state, preserving the shared 17px size and 14px right inset in both states.

### Information separators

Never use a center dot to separate interface information. Use a vertical bar
(`|`) with a space on either side instead, for example `A | Letter A` or
`6 lessons | 20 exercises`. Apply this consistently to metadata, summaries,
dropdown labels and other inline information across the system. This is a text
content rule; CSS alone does not replace separators in rendered strings.

### Surfaces and corner geometry

Use white panels, restrained pale blue fills, and quiet 1px borders.
Use squircles instead of sharp squares for interface surfaces and controls.
Squircle corners are the system-wide default for new and existing buttons, inputs,
dropdowns, cards, panels, and dialogs, including icon-only actions and pagination.
Do not introduce square-cornered versions of these elements in new designs.
Reuse `client/src/design-system.css`:
`--radius-control` (12px) for controls, `--radius-panel` (20px) for larger containers,
and `--radius-detail` (8px) for small nested details. Use `corner-shape: squircle`
with these radii; browsers without support retain the rounded-square fallback.
For inset cards, Nested card geometry owns the derived outer radius and takes
precedence over a fixed panel radius.
Preserve intentional circles (avatars, status dots, badge artwork), thin progress
tracks, and structural flush edges. Do not turn everyday controls into pills.
Do not introduce gradients, glass, glows, ornamental KPI tiles, or heavy shadows.
The interface chrome stays blue and neutral; semantic badges may use their own
documented category palette. Badge artwork and unlock celebrations follow their
explicit finish/effect rules; functional footer fades and the import return
control's shadow are scoped exceptions, not general decoration permissions.

## Layout and controls

- Reuse `DashboardLayout`, `studio-section`, `page-heading`, `btn`, and existing
  authoring forms. Keep page headings, toolbars, and results on the same edges.
- Use 20px catalog gaps and 24px panel gaps. Maintain equal outer gutters.
- Admin navigation ends with My profile, followed by Log out. The top-right
  account link remains available. Keep the learner and guest navigation order.
- Achievement controls include Search, Type, Sort, Status, then Gallery/List/By type. The search icon
  sits inside the input on the left, with reserved text padding.
- Never rely on an unscoped `sr-only` class: use an available helper or an explicit
  accessible name. Decorative icons use `aria-hidden`.
- Gallery uses four columns above 1100px, two from 641–1100px, and one at 640px or
  less. Collection shelves use three desktop columns, two on tablets, one on phones.
- Gallery and List share 12 results per page, a result range, page position, and
  Previous/Next controls. Switching between Gallery and List preserves their shared
  page. By type owns separate group pages; filter changes reset pagination as
  specified under Catalog and visual editor refinements.
- Pagination uses 44px squircle arrow and numbered buttons. Always expose first,
  current, and last pages; show immediate neighbors on desktop and more pages near
  either end. Show every page when there are five or fewer. Separate skipped ranges
  with noninteractive ellipses. Phones may omit neighbors to stay compact. Use
  `Pagination` across Gallery, List, and each By type group; mark the current button
  with `aria-current="page"`. Preserve accessible arrow names and result counts.
- Dropdowns and input fields share hover, focus, disabled, and invalid states in
  `client/src/design-system.css`, including borders, backgrounds and focus outlines.
  Default text inputs, textareas, native selects and custom picker triggers have
  white backgrounds and neutral gray borders (`--field-border: #dce1e8`). Hover
  darkens only the border (`--field-border-hover: #9aa4b2`). Reserve blue borders
  and rings for focus, red for validation errors, and muted styling for disabled
  fields. Do not use pale blue borders to indicate ordinary unfocused fields.
  Error outlines stay red on focus and disabled fields do not gain hover styling.
  Shared field rings use `:focus`, not only `:focus-visible`: native selects must
  show the same ring when clicked as text inputs do. Load shared field states after
  page styles so page-specific input rules cannot split their appearance.
- Board view was intentionally removed. Do not reintroduce it without a new need.
- Sliders (`input[type=range]`) use the borderless treatment originally defined
  for the course banner designer in `components/CourseCover.css`. Shared rules
  live in `design-system.css`: a 4px borderless track and 16px blue circular thumb
  with native range interaction, blue accent, transparent
  background, zero border, zero padding, no box shadow, and a 44px interaction
  height. Keep this treatment on hover, focus and disabled states; do not give
  sliders the surrounding box used by text fields. Keyboard focus retains an
  accessible outline; disabled sliders have a muted appearance. Keep visible
  labels and current values, and preserve native keyboard controls. Apply this
  to graphic font size, pattern angle and pattern density in the course designer.
  All sliders share the same dimensions: **4px track thickness**, **16px circular
  thumb diameter**, and **at least 44px interaction height**. These are the shared
  system dimensions, not measurements copied from another page. Reuse them for
  future sliders so the course designer and newer screens remain consistent.
- Keep keyboard focus visible, touch controls at least 44px tall (except the explicit
  inline question-video action exception in Course content editor), and disabled text
  readable. Controls with tablist semantics support arrow keys. The Write/Preview
  pressed-button group uses native button keyboard behavior, not tablist semantics.
  Provide loading, empty, retry, and error states.
- Motion is brief feedback. Respect reduced-motion preferences. Never hide content
  behind an entrance animation.

### Scrolling workspaces and course import

#### Course graphic disclosure and history

Course title and Description stay visible. Keep the Course graphic heading and
learner preview visible. Customize graphic starts collapsed and uses a separate
button with a chevron, `aria-expanded` and `aria-controls`.
Collapse only the manual banner settings, preserving their values and history.
Undo, Redo and Randomize appear beside the heading while expanded; the
chevron indicates additional manual editing options below. Keep learner preview
and the Save/Cancel footer outside this disclosure.
Expand the designer before focusing a graphic field with a validation error.

Place 44px squircle Undo and Redo icon buttons before Randomize graphic, to the
right of the Course graphic heading. Wrap the group below the heading when space
is limited. Use accessible names and tooltips, with disabled states at history
boundaries. Keep up to 20 graphic changes in editor memory only. Include manual
graphic changes and randomization, excluding title and description. Group each
slider drag or keyboard adjustment into one change and graphic-text typing into
one focus/blur edit. Undo/Redo preserves course details; a new graphic change after
Undo clears Redo. Loading a course starts fresh history; nothing is stored in the
database beyond the current saved graphic settings.

#### Page back links

Use `text-link editor-back-link` for the draft course and text import page-level
back links. Place them at the top left above the page heading, aligned to the
editor content edge. Use a decorative 16px left-arrow SVG, an 8px icon/text gap,
13px semibold blue text, transparent background, no border, no extra horizontal
padding, a minimum 44px click height, and 8px spacing before the heading. Hover
uses darker blue and an underline; keyboard focus uses a visible squircle outline.
Keep the destination in the label: Back to courses, Back to course, or Back to
course lessons. Use an
explicit route to that destination rather than browser history. Retain text on
small screens for these forms. Cancel stays in the form footer and remains
distinct from the page-level back link.

#### Course content editor

Manage content uses the approved outline-and-lesson sample: the shared editor
width, an outline sized with `clamp(280px,30%,380px)` and an editor that takes the
remaining space after the shared gap. This replaces the rigid 30/70 split so
medium screens retain a useful editing area. Empty and open editor cards fill the identical right column;
do not let generic form width caps shrink the open editor.
The outline follows the document below the measured header without an internal
scrollbar; stack it above the form at 1100px and below. Align lesson numbers,
titles and XP in each row, with a pale blue selected state and a quiet blue border.
Place neutral Up/Down actions beside the lesson details so they do not double the
outline height. Retain wrapping and 44px action targets on narrow screens.
Do not add per-lesson menus without defined actions.

**Pending consistency review — 30 November 2026; source: user screenshot correction.**
The course outline's hover, selected and focus-within surfaces cover the entire
row, including the Up/Down action area. Own the shared background and border on
`course-outline-row`, not only the lesson-selection button. Keep the arrow buttons
as independent controls with their own focus and disabled states. This clarifies
the selected-row rule above and supersedes the partial selection-button highlight.

Use outline actions instead of a manually editable order number. Changes remain
local until Save lesson order; offer explicit discard and guard navigation against
unsaved order. Disable reorder while a lesson is open, and for published, archived
or used lessons. Save the entire order atomically, reject stale outlines and preserve
lesson IDs, content, awards and learner records. Clear temporary order announcements
when order changes are discarded.

Place Edit course details and the available lifecycle buttons directly on the left
of the bottom header action row. Do not hide them in a More actions dropdown.
Keep Publish/Restore at the far right of that row, retaining
publication confirmation. Opening a lesson must not change its primary appearance
or insert conditional helper text that shifts the header. If clicked with a lesson
editor open, explain in the shared application dialog that it must be saved or closed first; do not
publish unsaved content. Disable publication while busy or when there are no lessons.
Leave a clear 16px
additional gap before Add lesson, beyond the lesson list's own spacing.
Place Import lessons as a 44px squircle icon link at the far right of the Course
outline heading row, with an accessible label and tooltip. Preserve its existing
availability rules. Wrap header actions on smaller screens without overflow. Keep
published, archived and used lessons read only.

Course status uses `CourseStatus` and shared `course-status-tag` styles with
decorative SVG icons and visible labels (or accessible labels in compact cards).
In the course content header, place the status above the title, aligned left.
Use a responsive 26–34px title with natural wrapping (a course-workspace exception
to the general page-title scale); never leave the status
floating to the right of a multiline title. Edit and lifecycle actions have
decorative SVG icons beside their labels; Import remains an icon-only link.
Group lesson title and XP on one compact desktop row, with the title taking
most space. Stack these fields on phones. Keep written material and sign settings
available below this row and preserve the existing card footer behavior.
Draft uses pale amber #fff3d8 with dark amber #7a5b22; Published uses pale green
#e7f3ec with dark green #35694e; Archived uses gray #eef1f5 with gray ink #586579.
Reuse `--status-*-bg` and `--status-*-ink` tokens; do not copy page-local palettes.
Keep these shared semantic color rules unlayered so page defaults cannot override
them. Scope achievement status colors to `.badge-status` to avoid course collisions.
All tags use the same compact squircle shape. Archived takes precedence if a
course has conflicting stored status flags.

Edit course details links from the lesson workspace include `?from=lessons`.
The details form's Back and Cancel then return to that course's lessons, even
after a refresh. Edits opened from Manage courses keep the course-list destination.
Accept only this known context, not arbitrary return URLs.

Lesson title, XP and written material precede Lesson signs and the always-open
Knowledge check section. Include selected sign and question counts. Preserve edits
while collapsed; reopen a section before focusing invalid fields.
When opening a saved lesson, collapse its saved questions by default. Newly added
questions start expanded. Validation reopens invalid questions without losing edits.
Lesson signs starts collapsed for saved lessons and expanded for new lessons;
sign validation errors reopen it. Question headers place a separate soft red
44px squircle trash button at the right; hide mutation controls in read-only mode.
Use `danger-icon-button`: pale red #fff0f1, dark red #a52b38, darker hover and
visible keyboard focus. Confirm question deletion with `AppDialog`.
Expanded questions put the MarkdownEditor prompt first, then an answer toolbar.
Follow Markdown authoring for its Write/Preview control and safe prompt variant;
text answer choices remain single-line inputs supporting inline Markdown syntax.
The editor exposes four answer types: Multiple choice, True/false, Sign with camera,
and Fingerspell a word. Legacy watch-and-choose and video-choice questions display
as Multiple choice and retain their sign links. Each Multiple choice answer has
its own Text/Video format selector, with text input or a published library sign selector and
available video preview. Non-camera questions may attach an optional question video.
Add question first offers the four existing answer types; selecting one creates
the matching fields, expands the question and focuses it. Keep the answer-type
selector for later changes.

Optional question video fields start behind Add question video. Existing media
and media errors reveal the selector; camera targets remain directly visible.
Remove question video clears only the active draft reference, remembering the
selection locally per answer type until Save lesson or editor unmount. Add restores
it if the sign remains published. Only the active reference is saved; closing or
discarding clears temporary memory. These actions never delete library media.

Both video actions remain content-sized text links with intrinsic width and start
alignment. Empty row space must not activate hover or removal. Per the explicit
user correction, these two inline actions have zero padding and no 44px minimum
height: this is an exception to the general touch-target rule. Retain keyboard
focus and text-link hover styling.

Question videos and video answers may use any published library sign, regardless
of Lesson signs. Distractors never automatically add teaching material. Only camera
targets must be lesson-linked and supported by the running recognition model.
Image support is deferred to the sign library update; do not add upload controls yet.
Multiple choice questions show a correct-answer dropdown
and Add choice on that row; retain 2–6 choices, single-line text or sign selectors,
inline errors and a trash action at the right of each row. Deleting the correct
choice clears the answer selection; never silently pick another answer.
True/false shows only its True/False correct-answer selector and optional question video, without choice
mutation controls. Recognition and fingerspelling show target sign/word fields,
without choice or correct-answer controls. Stack toolbar controls on narrow screens.
Only title and XP require author input for draft saving; lesson order is assigned automatically. Written material is required before
publication, not before saving a draft. Show library videos only where available;
do not invent thumbnails or require clips for text-only sign references.
Each question is also independently collapsible, with a 44px-or-larger heading
button, question number and short prompt summary. Use the shared
`exercise-editor-disclosure` styles, consistent 16px separation, and visible
keyboard focus. Keep fields mounted while hidden to preserve edits and reopen
the specific invalid question before field focus; Knowledge check itself never closes.
Read-only lessons still allow disclosure toggles, while their editable fields
and mutation actions remain disabled.

Use reusable `AppDialog` for application alerts and confirmations, including
unsaved-lesson discard and publish reminders. Native modal dialog behavior keeps
focus within the dialog, supports Escape and restores focus when closed. Focus
Cancel first for destructive confirmations. Use right-aligned actions and shared
squircle tokens. Browser-controlled refresh/tab-close warnings remain native.

Reuse the shared form footer with Close editor before Save lesson. Keep the
conditional down-arrow and functional fade synchronized with remaining content
above the footer. No extra card scrolling or viewport-fixed action bar.

Show Unsaved changes only when an editable lesson differs from its loaded/new
baseline. Confirm discarding before switching lessons, closing, or following a
page link; register the browser unload warning for refresh/tab close. Save success
is a status message; field errors are inline, with service failures as alerts.
These guards do not replace server publication and learner-record locks.

#### Shared form action footers

Use the text import footer as the reference for form actions throughout the system.
Place action buttons at the far right of the card's content area, with no extra
horizontal padding on the action group. Preserve the card's normal content inset
and the buttons' own internal padding. Place the conditional downward scroll arrow
at the far left on the same row. Cancel precedes the primary save/create action;
keep visual and keyboard order consistent. Controls wrap on narrow screens without
overflowing or introducing a separate alignment inset.

Keep the footer sticky at the viewport bottom within its own form card. Its base
is white. Above it, use one full-width vertical gradient: transparent at the top,
white at the bottom. Extend the fade to both interior card edges, including the
card's horizontal padding, while leaving borders and bottom corners visible.
Show the fade and down-arrow only while that card has content below the visible
area; hide both at the end. The fade ignores pointer events and must not block
controls. Keep enough separation so the final content remains readable. Do not
add a divider border, boxed action panel, or extra left/right action-group padding.
This functional scroll fade is an approved exception to the decorative-gradient
restriction. Individual cards keep their own actions; do not merge them into a
page-wide toolbar.

Form-and-preview editors use a centered working area up to 1300px wide, including
their page heading, with 24px column gaps. Extra wide-screen space belongs outside
the editor, not between its form and preview. Draft courses use a flexible form
and a 280–360px preview; text import uses equal flexible columns. Set grid children
to min-width:0 and let forms fill their tracks without separate width caps.
Draft course layouts stack at 1100px; text import stacks at 1000px. Do not add
height caps or overflow containers that change document scrolling or sticky behavior.
Course layout samples use a responsive grid with a 220px preferred minimum,
shrinking to one column on narrow phones. Keep the desktop learner preview below
the measured workspace header; disable its sticky position when stacked.
Course details uses an Outfit section heading within its legend, matching the
Course graphic heading in size and hierarchy.
Course designer field labels and option-group legends share 14px semibold (600)
body typography and the ink color. This includes Graphic text, Graphic layout,
Color palette, Font, Text weight and slider labels. Keep section headings distinct;
do not make fieldset legends thinner than ordinary field labels. Preserve explicit
font and weight samples inside the designer's selectable options.
Course title is required, marked by a red asterisk beside its label. Description
and graphic text are optional. Validate fields inline, focus the first invalid
field, and keep service failures in general alerts. Save stays enabled when the
form is editable so users can trigger validation; prevent submission while busy
or unavailable. Apply the shared form action footer rules above: Cancel before
Save at the far right, conditional SVG down-arrow at the far left, no extra
action-group padding, and a transparent-to-white fade above the white footer.

Keep the dashboard header above a fixed desktop sidebar. Measure the actual header
height into `--workspace-header-height`; anchor the sidebar immediately below it
with `bottom: 0` so it fills the remaining viewport and never shifts with document
scrolling. Reserve its width in the content grid. Reuse sidebar-width and gutter
variables across breakpoints; long navigation scrolls internally. On small screens,
use the compact, collapsible in-flow navigation instead of a fixed side column.
Avoid ancestor overflow that moves sticky card headers into an unintended container.

The text importer keeps actions inside their owning cards: Preview structure is in
the Course structure card; Create draft course (or Add lessons to draft) and Cancel
are in the Preview card. Titles remain at the top; actions belong at the bottom
of each card in a `position: sticky; bottom: 0` footer. Do not combine them into a
shared page toolbar or a fixed bottom bar.
Preview structure is blue before validation and after source edits. After a
successful preview it becomes white with a blue border; clicking it opens and
focuses the existing preview without another request. Keep its label unchanged.
Failed previews stay blue and retryable. Save remains visible but disabled until
a successful preview; editing source invalidates that preview. Import cards grow naturally with their content and use
document scrolling only: do not apply height caps or overflow scrolling to either
card or its preview content. Only the Paste your structure textarea retains its own
scrollbar. Apply Shared form action footers for sticky boundaries, action alignment,
conditional arrows and the full-width fade. Card cues track document content only:
unread text inside the independently scrollable textarea must not keep the card
arrow visible. Set both cards' margins, padding and heading metrics explicitly so
inherited panel spacing cannot lower one card. The course editor outline also
sticks below the workspace header.

At 1000px and below, the cards stack in source-then-preview order; the preview content
can collapse while its title and footer actions stay visible. A successful preview
opens it before focusing its heading. Footers remain inside their respective cards
at every breakpoint.
The text import dashboard grid has no extra bottom padding; the import page has
a modest 24px bottom inset. Place a 44px squircle up-arrow in the Preview card's
 sticky footer, absolutely positioned at its horizontal center 40px above the
 footer. It takes no layout space and never changes card height or action positions.
 Show it only when the preview exceeds the available viewport height and after scrolling 100px
 past the Preview heading's position below the topbar, rather than using the page's
 scroll offset. It scrolls to the Preview heading, smoothly unless reduced motion is
 requested. Use a blue fill, white arrow, soft downward shadow and slightly stronger
 hover shadow. This shadow is an exception for the return control, not regular
 cards. Do not use a separate viewport overlay or alter source card actions.
Validation alerts below the cards remain
in normal document flow and must still be reachable.
On desktop the source card follows the preview within the shared grid boundaries.
Short cards stick below the header; taller cards scroll naturally until their bottom
fits the viewport, then follow it. Recalculate that offset on size changes without
adding internal card scrolling. At 1000px and below, disable source following and
stack the cards; keep right-aligned footer controls wrapping within the card width.
At 800px and below, workspace navigation collapses and the layout becomes one column.
Keep focus and validation messages clear of sticky headers, and preserve source text
on preview errors.

## Achievement visual language

Center icon and color family come from the existing `metric`. Tier determines
shape. Admins customize borders, patterns, decorations, and color depth, while
those meanings stay consistent. The entire saved artwork is rendered as SVG, with
one viewBox, rounded line joins, and a consistent icon stroke style.

| Metric | Category | Center icon | Main color |
| --- | --- | --- | --- |
| `completed_lessons` | Learning | Book | `#2962f5` |
| `successful_practices` | Practice | Checklist | `#14716c` |
| `total_xp` | Experience | Lightning | `#8b6513` |
| `streak_days` | Consistency | Flame | `#ab4c19` |
| `perfect_lessons` | Precision | Target | `#254168` |
| `completed_courses` | Courses | Graduation cap | `#307044` |

| Tier | Shape | Finish upgrade |
| --- | --- | --- |
| Starter | Circle | Clean flat-enamel |
| Growing | Shield | Clean flat-enamel |
| Steady | Pentagon | Clean flat-enamel |
| Advanced | Hexagon | Clean flat-enamel |
| Expert | Octagon | Clean flat-enamel |
| Veteran | Decagon | Clean flat-enamel + vertical rivets |
| Elite | 12-Pt Seal | Ceremonial seal + top apex gem |
| Mastery | 16-Pt Royal Seal | Vibrant saturated palette + 4 cardinal gold studs |
| Legend | Tiara Starburst | Shiny metallic luster + diagonal gloss sweep & glints |
| Grandmaster | Sovereign Seal | CS2-style prismatic holographic foil (holo light-shine sweep & glints reserved for unlock animation) |

High-tier finishes (`Mastery` Vibrant, `Legend` Shiny, `Grandmaster` Holo) automatically propagate to `badge_design` decorations (`ribbon`, `wings`, `stars`), `laurel` borders, and background patterns (`rays`, `stars`, `diamonds`).

### Achievement unlock celebrations

- **Toast Banner** (top-right, non-blocking, auto-dismisses): Used for `T1–T5` (`starter` through `expert`) or whenever an achievement is earned mid-activity (lesson attempt / practice answer) so active signing is never blocked.
- **Center Reveal Modal** (full-focus with escalating shockwave rings, starburst rays, particles, and Web Audio chime): Used for `T6–T10` (`veteran` through `grandmaster`) and Secret Discovery unlocks at natural completion points. Grandmaster (`T10`) activates its prismatic holo light-shine sweep and animated holo border during reveal. Respects `prefers-reduced-motion: reduce`.

Tier means challenge difficulty, not measured population rarity. Standalone badges
can use any tier. A milestone group is optional, and milestone order only produces
an explicit admin suggestion. Adding a milestone or viewing a badge never changes
stored tiers. Admins may deliberately edit tier as a design decision.

Secret visibility is independent from tier and grouping. Until earned, the learner
API returns only the secret teaser and ID; it omits metric, target, tier, group,
icon, and design. The shared renderer always uses a neutral question mark for a
hidden badge. An admin's artwork preview may show its full design.

### Designer options and persistence

The Details and Designer tabs share one Save action. The learner preview shows
locked/earned states and artwork at small, medium, and large sizes. Undo/redo covers
design and tier changes; Reset restores the default recipe; Shuffle finds an
unused recipe within the current category/tier. Duplicate combinations produce a
warning, not an award restriction.

`achievements.badge_design` stores a versioned recipe, never arbitrary SVG markup:

```json
{"version":1,"border":"double","pattern":"solid","decoration":"none","finish":"classic"}
```

- Border: single, double, dotted, laurel.
- Pattern: solid, rays, stars, diamonds.
- Decoration: none, ribbon, wings, stars.
- Finish: classic, deep (within the category palette).

The 128 recipes per category/tier across six categories and ten tiers give
7,680 category/tier/recipe combinations (128 × 6 × 10).
Some choices are visually subtle, so this is a combination count, not a claim that
every pair is perceptually distinct. Duplication compares canonical recipes,
category, and tier. Validation rejects unknown versions, options, and extra keys.

`tier` defaults to starter. `milestone_group` is an optional display label, not a
foreign key or a new achievement requirement. `badge_design = null` preserves the
legacy temporary artwork until an admin chooses Start designing. New badges start
with the default SVG recipe. `profile_achievements` remains the award association.
Designer choices do not change eligibility, XP, hearts, or earned progress.

Guest learners receive the same shared SVG rendering through their temporary
catalog and isolated progress. No designer action writes guest data to production.
New conditional/composite challenge rules and earned-by percentages remain future
work; this release uses the existing six threshold metrics.

## Implementation references

- `client/src/data/badge-design.js`: categories, tiers, recipes, shuffle, suggestions.
- `client/src/components/BadgeSvg.jsx`: shared vector artwork.
- `client/src/components/BadgeDesigner.jsx`: admin controls and design history.
- `client/src/components/Achievements.jsx`: legacy fallback and collection rendering.
- `client/src/components/Achievements.css`: achievement layouts and studio styling.
- `server/src/badgeDesign.ts`: API validation and compatible legacy icon mapping.
- `server/src/db/schema/app.ts`: database fields and constraints.

Before shipping a new visual pattern, check desktop, tablet, and phone layouts,
keyboard use, long names, empty data, errors, and secret previews. Run client build
and lint, relevant tests, and browser inspection when available. Report any visual
check that could not run instead of treating a successful build as visual proof.

## Catalog and visual editor refinements — 27 November 2026

The By type view groups badges under Learning, Practice, Experience, Consistency,
Precision, and Courses. Each nonempty group has its own count and 12-badge
pagination. Search and type/status/visibility filters apply before grouping. Within
each group, sort by numeric target ascending, then name alphabetically, before
pagination. By type hides Sort; Gallery/List retain name/target/tier sorting.
Filter changes reset grouped pages. Gallery/List
keep their shared page when switching between those two views.

Details and Designer share a top-aligned preview beside the form above 768px; the
preview remains sticky on desktop and stacks below the form on smaller screens.
Tier shapes, borders, patterns, decorations, and color depth are chosen using
clickable SVG samples with text labels, keyboard focus, and a selected state. Each
sample uses the current category and the other current design choices.

Only Classic and Deep are offered. Legacy Soft recipes display as Classic and are
normalized to Classic when saved through the updated API. Existing database
constraints continue accepting Soft for backward compatibility; no destructive
backfill or schema migration is needed for this refinement.

Required field labels use a red asterisk beside the label, with an accessible
Required name and native required attributes where applicable. Do not add a
required-field explanation note. Optional labels stay as text.
Hints are optional and milestone group is
required only for a milestone series. Validation shows a red border and a specific
message below each invalid field, preserves entered values, opens the appropriate
editor tab, and focuses the first invalid field after Save. Correcting a field
clears its error. API validation returns a field-error map for the same treatment.
Connection failures remain general alerts. Earned requirement locks, secret
masking, tier semantics, and isolated guest-session behavior remain in force.

## Visual exercise controls

Use the shared `ExerciseChoices` component for lesson and Practice video questions.
Playback controls remain separate from answer selection. Use neutral numbered
video labels in learner views. Desktop video choices
use two columns; phones stack them. Preserve the shared squircle tokens and field
interaction styles. Camera spelling shows a wrapping row of letter cells, marks the
current letter and captured letters, and offers explicit submission after capture.
Authoring previews do not create graded attempts or request camera permission.

Question videos and answer-choice videos now autoplay muted and loop in learner
exercises and question previews. Keep controls and manual Play available when
autoplay is blocked. Videos in the same exercise share a playback group and may
play simultaneously; playback outside that group is paused. Closing/leaving the
exercise stops its players. Individual authoring sign-preview toggles remain
exclusive, with only one expanded at a time.

### Shared dropdowns, save indicators and persisted deletions

Use `CustomSelect` for short option lists, including exercise settings, achievement
filters/forms and arcade configuration. It reuses the nonmodal SignPicker behavior
without search or video actions. Keep `SignPicker` for searchable library lists.
Both use the same neutral borders, chevron inset, focus/error styles, label-only
focus behavior, keyboard selection and outside-click focus transfer. Preserve
disabled fields and options, accessible labels and existing form-state callbacks.

Keep lesson exercises in authoring order. Always randomize the order of text/video
multiple-choice answers using a server-provided permutation tied to the attempt ID.
Do not show a Choice order selector or persist a random/fixed preference.
Keep True/False in its familiar order. Do not reshuffle on re-render, refresh,
submission retry or resume. Preserve choice IDs for selection and grading.
Do not add an exercise-order selector to the editor.
The whole dropdown trigger, including its caret, toggles the menu. Decorative
caret SVGs pass pointer events to the trigger; prevent implicit label activation
from synthesizing a second toggle when nested trigger content is clicked.
In the answer-type menu, show a compact neutral Current tag on the last
database-saved type, independently of the checked draft selection. New unsaved
questions have no Current tag. Move it only after a successful lesson save.

Switching answer types preserves each type's choices, correct answer, selected
sign and target word in memory for the editing session. Restore when switching
back; only the active type is included in Save lesson. Keep the shared question
text when switching. No destructive confirmation is needed for this reversible
switch; saved-item deletion still confirms. Clear alternatives when the question
editor unmounts (closing/discarding or leaving the lesson), not when collapsed.
The answer settings row fills the container with two equal columns when no Add
choice action is present, and stacks on small screens.

Show compact `SaveState` icons/text in lesson and question headers: Saved (green),
Unsaved changes (amber) and Not saved yet (neutral). Derive states from the last
server-confirmed baseline and stored IDs; failed saves retain unsaved states.
These indicators do not imply autosave. On narrow question headers, retain the
accessible label/tooltip while showing just the icon. Guest learner messages say
Saved for this session rather than suggesting permanent database progress.

Saved question, saved choice and saved lesson-sign-link removal requires AppDialog
confirmation. Cancellation preserves the draft. Explain that removal is pending
until Save lesson succeeds, and that unlinking does not delete a library sign.
Replacing a saved demonstration also confirms before removing the old file.
Maintain Cancel-first focus and red destructive actions. Removing new unsaved
items may happen directly. Existing publication and learner-record locks remain.

### Searchable sign picker

Use `SignPicker` for question videos, video answer choices and camera target signs.
It handles long sign lists, while `CustomSelect` handles short fixed-option lists.
Search matches sign names, meanings and categories. Results scroll within
the picker and show selection checks, metadata, and a separate preview button;
previewing never changes the selected sign. Only the requested preview loads a
video. Missing clips disable Preview with a No video available tooltip, without hiding an otherwise eligible sign.
Use an anchored nonmodal top-layer popover clamped to the viewport on desktop and
phones. Measure its actual content height and keep a 6px gap to the trigger above
or below; reposition when search/preview content changes. Do not reserve a fixed
height that leaves short option menus detached from the field.
While the page scrolls, move the menu by the trigger's exact position delta,
preserving its opening side and height instead of pinning it to a viewport edge.
Dismiss without stealing focus once the trigger leaves the viewport; scrolling
inside results must not reposition the menu. Highlight the entire sign row on
option hover or keyboard focus, including behind the separate Preview action.
A restrained shadow is allowed here. Remove visible titles and close buttons: short menus show
options and keyboard hints; sign menus add search and sign results. Preserve an
accessible dialog name and the useful keyboard-hint footer.
Short option menus use compact 8px padding/gaps and 44px option rows. Start at
260px wide and expand for the measured labels/checkmarks and keyboard hints,
clamped to viewport gutters. Keep choices and keyboard hints on single lines;
on exceptionally narrow screens the hints may scroll horizontally. The exercise
Format control reserves 112px so Text/Video and the chevron remain fully visible.
Label clicks focus the picker trigger without opening it. Direct trigger clicks,
Enter/Space and ArrowDown open it. Outside pointer clicks and keyboard focus
changes close it without consuming the interaction or restoring focus to the old
trigger; the newly clicked control receives focus normally. Escape, selection and
trigger toggle return focus to the trigger. Do not trap focus in this picker.
Retain the focused border/ring while the menu is open even when focus moves to
its search/results. Clicking the trigger again closes the menu but leaves its
focus highlight. Label clicks highlight/focus only; outside clicks transfer
focus and remove the old highlight. Invalid open fields retain red feedback.
Native and custom dropdown arrows in the course editor use the same 17px chevron
and 14px right inset via `--dropdown-arrow-size` and `--dropdown-arrow-inset`.
Arrow keys navigate results, Enter selects, and Tab reaches preview controls.
Keep a labeled search, empty states, optional Text only action, disabled/read-only
behavior and field-specific error descriptions. Picker triggers use the canonical
input hover/focus/invalid/disabled rules and shared squircle tokens. Video fields
offer published library signs; camera fields retain lesson/model restrictions.

### Authoring previews and popup roles

Selecting a sign never expands or loads its video automatically. Use the shared
`SignPreview` toggle beside the picker, immediately before the choice trash action.
It expands below the field, starts muted autoplay and looping with controls, and
stops/unmounts on close, sign change or section collapse. `SignPreviewProvider`
coordinates the editor and picker so only one sign preview is open at a time.
Opening a picker or a question preview closes the previous sign preview. Keep
manual playback available when the browser blocks autoplay.

Keep `AppDialog` for compact confirmations and messages. Use the separate reusable
`ContentPreviewModal` for roomier content previews, with a title, X close action,
optional footer and responsive scrollable content. Both reuse `useModalDialog`
for native focus containment, Escape, video teardown and restoring trigger focus.
Content modals additionally dismiss when the backdrop is clicked.

An Eye icon button for Preview question sits immediately before the question
trash action in the header when the question is active and has no validation
errors. It remains available when that valid question is collapsed. Hide it while
errors remain, as specified under Question headers and dropdown indicators. Do not
add a second preview action at the bottom. Use the whole-card hover border and
focus outline alongside the header's idle/focus/error surface. Keep disclosure and action buttons separate.
Preview actions share the trash button's 44px squircle geometry with a subtle 1px
muted semantic border, darker than the fill but softer than the icon:
Preview `--action-preview-border` (#c4d3f2), Delete `--action-danger-border`
(#edc8cf). Keep the original backgrounds: Preview #edf3ff (hover #dfe9ff),
Delete #fff0f1 (hover #ffe0e4). Adjust border tokens independently of fills.
Use border-box sizing so the border does not enlarge or shift the buttons. Preserve the existing
keyboard focus outlines and disabled states. Preview and Delete retain their
soft-fill treatment: blue for Eye/question and Play/video, red for delete, with
darker semantic hover states and visible keyboard focus. Eye and Play must remain
visually distinct icons.
In the course content editor, use an 8px gap between paired action buttons and
between a sign picker and its Preview action. Keep action buttons and picker
triggers 44px tall, except the text-sized Add/Remove question video links documented
under Course content editor. Media-field labels sit 8px above their control; remove the
ordinary label margins inside these wrappers so spacing does not accumulate.
Keep 16px vertical separation around standalone media fields.
Use `--action-preview-bg` (#edf3ff), `--action-preview-hover-bg` (#dfe9ff),
`--action-danger-bg` (#fff0f1), `--action-danger-hover-bg` (#ffe0e4),
`--danger` (#a52b38), and `--danger-dark` (#87212d) for those actions. Reuse
`--accent`/`--accent-dark` for preview icons instead of copying color literals.

Question preview uses a compact 680px-wide modal, 16px body padding, 8px choice
gaps and a two-column video choice grid (one column below 380px). Fit videos
without cropping: question clips cap at 110px and choice clips at 130px, scaling
with viewport height. Keep playback controls and autoplay/loop behavior. Ordinary
questions should fit without scrolling; retain body overflow as an accessibility
fallback for long content, small screens and browser zoom rather than clipping it.

The question preview shows
the current unsaved prompt, media and choices in a content modal. Answers and
correct/incorrect feedback exist only in local preview state: no attempts, XP,
hearts or progress writes. Camera questions show instructions and targets without
requesting camera access. Read-only review can open previews while fields and
mutation controls remain disabled. Closing or reopening resets preview feedback.
Remove replaced automatic previews, duplicate preview state and obsolete styles;
retain existing exercise/import compatibility code.

## Profile and Achievement Hall — 27 November 2026

The Profile screen uses a 30/70 two-column top row beside the dashboard sidebar:
the left card (30%) shows the learner's circular preset avatar, display name, role
tag, and Level & EXP progress bar, while the right panel (70%) hosts the Achievement
Hall showcasing up to three earned badges inside a flat ASignX Navy (`--ink`,
`#18294c`) squircle frame using the shared `BadgeArt` / `BadgeSvg` renderer, with
a Customize Hall modal dialog showing all badges as their actual artwork—unlocked
badges in full color and selectable, locked badges greyed out and disabled.
Avatars use approved preset icons only (no initials fallback).

A horizontal rule separates the top row from a two-column lower area: Basic
Details (with on-demand editing) and Learning Summary on the left, and Minigame
Highscores (ASignStrike personal bests saved in the browser across Alphabet
Patrol, Timed Word Defense, and Endless Word Defense) on the right, without
introducing gradients, glows, or heavy shadows.

## Skeleton loading — 29 November 2026

All initial page and panel loading states use the shared skeleton primitives in
`client/src/components/Skeleton.jsx` and `client/src/components/Skeleton.css`
rather than plain `"Loading…"` paragraphs.

- **Visual rules**: Flat blue-tinted placeholders (`#e4ecf8` on white/pale-blue
  panels; `rgba(255, 255, 255, 0.16)` with `tone="navy"` inside dark `#18294c`
  surfaces such as the Achievement Hall), squircle corners matching
  `--radius-panel` / `--radius-control` / `--radius-detail` (or the actual derived
  radius for nested cards), circular shapes for
  avatars and badge artwork, and a gentle opacity pulse (`1 → 0.48 → 1` with a
  `120ms` delay to prevent flashes on fast responses). No gradient shimmers,
  glows, or heavy shadows. Under `prefers-reduced-motion: reduce`, skeletons
  render as static blocks.
- **Accessibility**: Wrap placeholder groups in `SkeletonGroup` (which provides
  `role="status"`, `aria-busy="true"`, and a scoped `.skeleton-sr` label) while
  keeping visual placeholder shapes `aria-hidden="true"`. Preserve existing
  `role="alert"` error and retry UI.
- **Future pages & updates**: New screens and layout revisions must reuse the
  shared primitives (`SkeletonGroup`, `SkeletonBlock`, `SkeletonText`) or
  pattern components (`WorkspaceShellSkeleton`, `CourseListSkeleton`,
  `CourseGridSkeleton`, `BadgeGridSkeleton`, `LessonSkeleton`, `VideoSkeleton`,
  `FormPanelSkeleton`, `StatRowSkeleton`) and mirror the screen's real CSS grid
  classes so there is no layout shift when data resolves. Show skeletons on
  initial load (`data === null && !error`) without blanking out already-loaded
  content during background refreshes.


## Weekly leaderboard — 1 December 2026

Status: Pending consistency review | Source: user-approved leaderboard samples,
privacy discussion and authorization to build Weekly XP first; implementation: Codex.
Scope: DashboardLayout, Leaderboard, WeeklyStanding, LeaderboardVisibility,
ProfileAvatar and shared leaderboard CSS/Skeleton primitives.
Supersedes: the leaderboard proposal's standalone /leaderboard route, UTC reset,
default-visible profiles and large podium treatment. Streaks/All-Time remain future
work; no league, promotion or arcade-score board is introduced here.

Place Leaderboard in learner/guest workspace navigation before My progress, at
/dashboard/leaderboard. Admin navigation and role redirects remain unchanged.
Reuse the existing white workspace shell, navy/cobalt tokens, Outfit/DM Sans,
20px panel and 12px control squircles, preset avatar glyphs and BadgeArt renderer.
Use a flat ranked list with a pale-blue current-user row. Three columns carry rank,
learner identity and right-aligned tabular Weekly XP. Show up to three earned,
non-secret featured badges; never expose email, IDs or locked/secret badge details.
Equal scores share competition ranks (1, 1, 3); names only stabilize display order.

Desktop keeps a compact Your standing panel beside the list, sticky below the
workspace header; below 1000px it moves above the list. On phones wrap names and
badge artwork inside the identity column without horizontal page scrolling.
Initial results show 20 learners; Show more adds 20 up to 100 while the private
standing remains available regardless of page position. A compact dashboard card
links to the same page. Hidden learners get their private XP but no public rank.
Zero-XP visible learners get Continue learning rather than a fabricated rank.
A guest preview offers Log in/Create account without fetching live rankings.

Add the Profile visibility setting only for registered learners. Default to off;
explain exactly which profile fields become visible. Saving uses the shared
success toast; failures preserve the checkbox draft. Hiding does not erase scores.
The board uses Monday 00:00 Asia/Manila boundaries, stored as UTC instants, and
retains the existing replay XP rate. Refresh after learning activity, visibility
changes, returning to the page and the weekly boundary; avoid continuous polling.
Keep already-loaded standings during refresh, with a stale-data notice on failure.
Initial loading mirrors actual row geometry using shared Skeleton components.
Empty weeks and recoverable errors have their own concise panels/actions. A board
read failure uses its inline retry panel to avoid duplicate popup messages.

Validation record: source/build and automated checks do not finalize these rules.
A compiled visual consistency review of the page, dashboard and Profile is pending.

Implementation validation — 1 December 2026: real-browser fixture checks at
1440px, 768px and 390px verified the workspace route, no horizontal overflow,
visibility save toast, hidden-name exclusion, and error/retry recovery with no
JavaScript exceptions. Fixtures intercepted requests; no real learner writes.
This is not the final compiled design approval or a live-database review.


### Leaderboard visibility and XP source revision — 1 December 2026

Status: Pending consistency review | Source: user clarification of archive versus
beta test deletion, and request for everyone to be visible by default.
Scope: leaderboard data source, Profile visibility setting and explanatory copy.
Supersedes: default-off opt-in and separate preserved ranking history described
above. The established leaderboard layout, mobile behavior and privacy control stay.

Registered learners are visible by default, including existing learner profiles
when the forward migration runs. The checkbox remains an opt-out control; learners
can hide themselves afterward and still browse standings. Admins and guests remain
excluded. Explain the default and hiding option beside the control.
Use the original xp_awards ledger for weekly rankings: archive retains XP, while
permanent deletion of beta test content removes its XP and ranking contribution.
No duplicate ranking ledger or copying trigger remains. Do not finalize this
revision before the compiled consistency review.

## ASignLearn curriculum preview

Status: Pending consistency review | Added: 1 December 2026
Source: Xian's curriculum proposal, confirmed correction-queue/persistence rules,
and authorization to develop phase 2. Author: Codex.
Scope: the isolated `client/learn-preview.html` prototype; proposed future learner
path, exercise player and curriculum builder. Supersedes: automatic advance after
answer feedback and restart-on-leave proposals within this overhaul only.

Keep the existing blue/white palette, Outfit/DM Sans typography, shared buttons,
control/panel squircles, course graphics, dialogs, toasts and skeleton primitives.
Use a quiet workspace frame and one clear next action. Course progress belongs
with the course; exercise progress counts unique resolved questions, not submitted
responses. Mark optional and locked activities in words with icons where useful.
After grading, keep feedback visible until Continue; distinguish eventual
completion from first-try accuracy. Zero-heart recovery states retain saved progress
and link to Practice and lesson material. Leave preserves the current attempt.

Keep prototype-only state selectors, reset controls, local publishing and simulated
camera outcomes in clearly labelled review controls. Do not represent sample
recognition as a real assessment. Missing ASL assets use explicitly labelled media
slots; do not invent educational handshapes. Preview persistence uses an isolated
browser key and does not imply permanent guest progress or implemented server
storage. Use shared skeletons for the layout's loading state. Compiled visual
consistency review remains pending; preview checks do not finalize these rules.

### ASL interaction families

Status: Pending consistency review | Added: 1 December 2026
Source: Xian's approved refinement of the learner preview. Author: Codex.
Scope: choice, matching and sequencing samples, gallery and authoring controls.
Supersedes: separate image/video interaction categories, standalone typing,
uppercase/lowercase matching and letter-only sequencing without sign media in
this overhaul's initial preview and target specification.

Keep text multiple choice and true/false for understanding lesson material.
Choices share an interaction with text/image/video answer content and optional
prompt media; true/false is a two-option format. Group the gallery into choices,
matching, sequencing, camera signing and fingerspelling. Matching must include sign
media. Sequencing either arranges fingerspelling clips or arranges letter tiles
after watching a fingerspelled sequence. Two occurrences of a letter get two
distinct tiles. Provide independently labelled 44px reorder buttons and visible
keyboard focus. Do not imply that these spelling activities teach ASL sentence
word order. Continue to label unconnected media and camera simulations clearly.

#### Exercise continuation and box choices

Status: Pending consistency review | Added: 9 December 2026
Focused player revision: 9 December 2026 | Source: Xian's approved minimal sample
and request to retain readable compact videos. Supersedes: the active exercise's
lesson heading, guest-session subtitle, Review material footer
and visible resolved-question count. Keep the workspace shell and lesson-material
screen. During an exercise show the progress bar, a centered navy semibold prompt
at 22-30px with 1.4 line height, and the answer controls. Keep progress accessible
through the native progress element's name and values. Retain completion, feedback,
recovery and heart states when needed. Question videos remain between the prompt
and choices at up to 320px square; answer videos fit up to 280px square. Preserve
contain sizing, playback controls, autoplay/loop and loading previews. This extends
Exercise sign media sizing and alignment without changing square aspect ratios.
Return control revision: 9 December 2026 | Source: Xian's correction.
Status: Pending consistency review. Keep a compact secondary Return to course
control above the progress bar throughout the exercise, including feedback and
completion. This supersedes removal of the course return link in the focused
player revision. Navigation preserves saved attempts and pending submissions.
Layout revised: 9 December 2026 | Source: Xian's request for two rows of choices.
Use two columns for text and media box choices, giving four choices two rows.
True/False occupies one two-choice row. Stack choices below 600px for readability.
This supersedes the single-column desktop text-choice layout.
Source: Xian's explicit additions to the exercise improvement plan. Author: Codex.
Scope: learner exercise completion and multiple-choice/true-or-false answers.
Supersedes: completion Back as the primary action when a next exercise exists;
visible radio-button choices and separate Check answer for multiple choice.
Extends: Friendly Journey learning path and ASL interaction families.
Implementation status: Implemented 9 December 2026; compiled visual review pending.

- After completing an exercise, replace the primary Back action with Next exercise.
  Resolve the next available published exercise in saved course order, continuing
  into later lessons and units when the current lesson has no remaining exercises.
  Respect existing unlock requirements. At the end of the course, offer a clear
  return to the course journey instead of a Next exercise action without a destination.
- Render multiple-choice answers as clickable box choices, including questions
  with prompt videos and answers containing videos. Reuse shared choice styling,
  media frames, keyboard focus and accessible control semantics; remove visible
  radio circles. Selecting a choice submits it directly, without a separate
  Check answer button. Prevent duplicate submissions while grading and retain
  server-confirmed feedback until Continue.
  Whole-card activation revised: 9 December 2026 | Source: Xian's explicit correction.
  Implementation correction: keep the stretched answer button statically positioned
  so its overlay uses the card as its containing block. Card-area clicks also
  activate the same choice, excluding independent playback/retry controls and the
  answer button itself to avoid duplicate submissions.
  Status: Pending consistency review. Extend the native answer button's hit area
  across the entire card, including padding, image and video previews. Apply the
  same interaction to text, mixed-media and True/False choices. Hover, selection
  and keyboard focus belong to the whole card, superseding label-only activation.
  Video choices retain an independent accessible Play/Pause control above the
  selection area; media retries remain separately operable. Prompt videos retain
  native playback controls. Disabled/unavailable cards cannot submit answers.
- Render True and False as two box choices using the same visual family instead
  of visible radio buttons. Immediate submission is specified above for multiple
  choice only; this requirement does not change true-or-false submission behavior.

Preserve server grading, heart rules, correction queues, earned awards and guest
isolation. Verify continuation within a lesson, across lessons/units, at locked
content and at course end, plus text/video choice activation and keyboard access.
Review these additions against the owning rules before finalizing consistency.

### Connected curriculum question controls

Status: Pending consistency review | Added: 2 December 2026
Source: user's instruction to align the builder with this guide and the approved ASL interactions
Scope: AdminCurriculum and CurriculumQuestionFields
Supersedes: none; extends the approved curriculum preview guidance

Use the existing admin sheet, shared CustomSelect, form skeleton, brand buttons and
success toast. Group prompt, XP, answer key and media under each question's fieldset.
Use published sign-library choices for videos rather than entering storage paths.
Keep correct matching pairs and sequence order labelled explicitly in the admin
editor. Movement controls need accessible names and the existing button targets;
show their disabled boundary states. Text multiple choice and true/false share the
choice family. New controls require desktop/phone visual review before final approval.

### Connected curriculum hierarchy actions

Status: Pending consistency review | Added: 2 December 2026
Source: user's instruction to align builder creation and ordering with this guide
Scope: CurriculumHierarchyControls
Supersedes: none; extends Connected curriculum question controls

Use the shared admin surface and selects for choosing a creation parent. Keep the
title and Create draft action together. Structural edits remain disabled while
question edits are unsaved. Reuse brand secondary buttons for movement controls,
name the affected item and direction accessibly, and disable boundary moves.
Creation retries retain the submitted identity and prevent editing the pending
request until it is recovered. Verify density and keyboard flow in the browser
before marking the combined builder design reviewed.

### Sign image choices

Status: Pending consistency review | Added: 2 December 2026
Source: approved image/video choice family and existing design guide
Scope: CurriculumImageLibrary, LearningImage and ExerciseChoices
Supersedes: placeholder-only image choices in the connected player

Use the existing admin card and shared selects for sign-image upload and choice
selection. Show images in the shared media-choice grid, contain their aspect ratio
without cropping hand details, and use the control-radius token. Name learner
choices by position, as video choices do. Image loading uses the shared skeleton;
unavailable media has an explicit error and disables choice selection. Review the
combined image/video layouts at desktop and phone widths before final approval.

## Hierarchical text-import preview

Status: Pending consistency review | Added: 2 December 2026
Source: user-requested latest-structure text import and guest sample
Scope: CourseTextImport and CourseImportOutline
Supersedes: flat lesson/question import preview and Add lessons to draft wording

Keep the existing equal-column importer, shared Markdown, course cover, skeletons,
form actions and sticky footer rules. The preview follows Unit → Lesson → Exercise
→ Question in source order. Show totals from the resolved plan, lesson XP budgets,
exercise required/optional status and actual per-question XP. Distinguish reading-
only lessons. Correct keys appear only in this administrator preview. Video choices
keep neutral labels; matching and sequence previews show their saved correct order.
Wrap long headings and stack at the existing breakpoint. Save remains disabled
until the current source has a successful preview. Use Add units to draft for append.
The example is an explicitly loaded draft template, never seeded catalog content.

## Sign-library video and image demonstrations

Status: Pending consistency review | Added: 3 December 2026
Source: Xian-approved administrator/learner sample and implementation request
Scope: AdminSigns, SignImagesEditor, SignMedia, lesson material and sign previews
Supersedes: video-only sign previews and the earlier deferral of sign-image authoring

Retain the existing searchable list and detail editor in the workspace shell. Show
video first and an ordered image collection beneath it. Labels are optional;
accessible image descriptions are required. Use neutral repeated rows, existing
shared form controls, primary/secondary buttons and reorder/remove icon buttons.
Image edits are staged until Save images; include Discard and unsaved-change guards.
Reuse shared skeletons, retryable media states and the workspace AppDialog. Preserve
the whole hand with contain sizing. Thumbnails select an image, Enlarge opens a
keyboard-accessible dialog. Image-only and single-image signs need no artificial
stages. Stack rows and actions at phone widths without horizontal scrolling.
Published text stays read-only; media maintenance updates linked lesson material.
Do not use generated mockup hands as learning material; administrators supply the
reviewed photographs and videos. Image question options remain a separate update.

## Exercise video playback and paused previews

Status: Pending consistency review | Added: 3 December 2026
Source: Xian request for looping exercise videos and a visible paused preview
Scope: ExerciseChoices, CurriculumAnswer and shared SignVideo
Supersedes: click-to-play matching/sequencing clips and preload-none paused videos

Exercise demonstrations and choice/matching/sequencing clips autoplay muted and
loop. Clips in one question share a playback group so starting one does not pause
its peers. Keep visible playback controls. Shared video playback preloads frames;
non-autoplay demonstrations seek just into the recording on metadata load to
show a real frame before Play rather than a blank rectangle. No fabricated poster
or extra uploaded image is required. Browser autoplay restrictions still apply.

## Progressive image and video loading

Status: Pending consistency review | Added: 3 December 2026
Source: Xian-approved LQIP/blur-up loading across shared learning media
Scope: SignVideo, SignImage, LearningImage and ProgressiveMedia
Supersedes: empty full-media containers while source bytes load

Reserve a 16:9 video frame and 4:3 image frame before network requests complete;
use contain sizing so the full hand remains visible. Show a decorative tiny JPEG
blurred preview while decoding the original. Replace it with the loaded image or
video frame over 160ms, without resizing the frame. Respect reduced-motion settings.
Keep the existing shared skeleton as fallback for media without a preview, and
preserve retryable errors, controls, muted autoplay and exercise looping. Previews
must be generated from the actual uploaded media, never fabricated signing imagery.
This applies to learning media and previews; camera capture and vector UI artwork
retain their current behavior. Draft preview metadata follows media permissions.

## Server-generated preview maintenance

Status: Pending consistency review | Added: 3 December 2026
Source: Xian approval of FFmpeg/Sharp preview generation
Scope: administrator media upload and maintenance controls
Supersedes: client Canvas/headless-browser preview generation; the blur-up visual rule remains

Generate blurred previews on the server after successful uploads. Keep upload
success independent of preview processing. Reuse existing text-link buttons for
Generate missing preview(s), disabled during other saves or unsaved image edits.
Show queued/retry notices using the editor's existing status/error treatment.
The media viewer retains its fixed frame, blur-up transition, reduced-motion
support, skeleton fallback and normal playback controls.


## Aligned sequencing positions

Status: Pending consistency review | Added: 6 December 2026
Source: Xian approval of the aligned signs/letters sample
Scope: learner exercise player and administrator question editor

Use the existing white, navy and blue exercise treatment. Show a fixed reference
above each numbered answer space. Keep hand media centered with contain sizing,
blur-up previews and normal video controls. Videos autoplay muted and loop.
Retain readable media widths on small screens with a horizontally scrollable
position row, rather than shrinking signs into thumbnails. Keep the answer bank
below the row and do not add decorative header pills.

Whole-card dragging revised: 9 December 2026 | Source: Xian's explicit correction.
Status: Pending consistency review. Supersedes: dragging only by the bottom handle.
The entire answer tile, including video/image and padding, supports pointer dragging
and tap selection in the bank and in filled positions. Stretch the native selection
button across the card so keyboard activation and pointer capture share one control.
Retain a separate Play/Pause control and operable media retries above the drag area;
reference videos retain native controls. Disabled tiles cannot move. Selecting a tile
and then a space must work with taps and keyboard activation. Show selected and
target states in blue, announce placements, and preserve focus after moves. Allow
swapping, returning and resetting tiles before Check answer. Do not reveal
correctness while arranging. Keep Check answer unavailable until every position
is filled and no media has a known loading error. Media captions and alt text must
not reveal the private letter for sign answer tiles.

The editor offers free order, signs to letters, and letters to signs. Aligned
positions select published alphabet sign media and derive the letter from that
sign; avoid requiring administrators to enter duplicate answer keys manually.


## Welcoming authentication layout

Status: Pending consistency review | Added: 7 December 2026
Source: Xian selection of the Welcoming authentication sample
Scope: login, registration, password recovery/reset, email confirmation and guest entry
Supersedes: public marketing header/footer and centered standalone auth form layout

Use a pale blue branding panel alongside a focused white form region. Reuse the
actual ASignX logo and decorative hand artwork; the artwork is not an ASL lesson.
Keep one heading, brief supporting copy and one primary action. Login offers a
separate outlined Try as a guest action and a quiet registration link. Place
Forgot password beside the password field, before the submit action. Remove
redundant helper paragraphs, header pills, feature cards and marketing navigation.
Use the shared button, input, focus and radius tokens. Password visibility must
remain keyboard accessible. Keep errors, resend controls, recovery instructions
and safe return destinations. Confirmation and guest initialization use shared
skeletons. Login/logout success remains communicated by redirect alone.

At narrow widths, collapse the branding panel to a logo row, hide decorative
artwork, retain Back to home and place the form below with 24px side clearance.
Allow the registration and recovery forms to scroll naturally at short heights.

## Welcoming auth illustration and control shapes

Status: Pending consistency review | Added: 7 December 2026
Source: Xian approval of the updated two-person Welcoming sample
Scope: shared authentication layout and form controls
Supersedes: the small single-hand illustration in the initial Welcoming layout

Use the decorative two-person communication illustration at a readable size in
the pale blue panel. Keep the actual ASignX logo and the copy A little progress,
every day / Build confidence, one sign at a time. The image is decorative, with
empty alt text, and must not be presented as an instructional ASL demonstration.
Reserve its dimensions and hide the decorative panel content on mobile.

Inputs, buttons and button-style links use corner-shape: squircle with the shared
radius tokens. Nested controls follow inner = max(outer - padding - border,
outer / 2). Browsers without corner-shape retain the shared border-radius fallback.

Motion proposal, pending user choice: keep the illustration static, fade the old
form out over 140ms, then fade/slide the new form 18px into place over 280ms;
reverse direction for return to login. Honour reduced motion. The standalone
auth-motion-preview.html demonstrates this proposal, with pause/manual controls.
Do not auto-switch the actual authentication pages. Preview forms do not submit
credentials. The real login/register routing has not been animated yet.

## Authentication field spacing

Status: Pending consistency review | Added: 7 December 2026
Source: Xian correction of excessive label-to-input spacing in the motion preview
Scope: shared auth forms and authentication motion preview
Supersedes: combined label gap and input/password-wrapper top margins

Use one 6px gap between a field label and its input or password wrapper. Remove
input and wrapper top margins so inherited flex gaps cannot double the spacing.
Keep the 20px spacing between fields and the existing input/button dimensions.

## Login and registration transition

Status: Pending consistency review | Added: 7 December 2026
Source: Xian approval to implement the authentication motion preview
Scope: real login/register links in the shared authentication layout
Supersedes: preview-only motion proposal above

On ordinary login/register link activation, fade/slide the outgoing form 12px over
140ms, navigate with its full safe query string, then fade/slide the incoming form
18px over 280ms. Reverse direction when returning to login. Keep the illustration
and surrounding shell still. Animate the form itself without cloning its fields.
Focus the incoming heading for keyboard and screen-reader orientation. Honour
reduced motion with immediate navigation; browsers without animation support
navigate normally. Preserve modified clicks/new tabs and browser history. Abort
pending animation on unmount so it cannot trigger a late navigation. The actual
pages never auto-switch; only the standalone preview loops.

## Authentication account-switch links

Status: Pending consistency review | Added: 7 December 2026
Source: Xian correction of the registration account-switch prompt
Scope: login/register account-switch prompts, including the motion preview

Keep introductory prompt text grey and regular weight, outside the link. Only the
action text (Log in / Create an account) is clickable, blue and semibold.

## Learner Overview and shared decorative illustration

Status: Pending consistency review | Added: 8 December 2026
Source: Xian approval of the simplified Overview sample, retaining all four stats
Scope: learner/guest Overview and the shared authentication illustration
Supersedes: Overview course catalog, account information rail and weekly ranking panel

Keep the existing workspace shell. Place enrolled courses, lessons completed,
learning XP and day streak immediately after the greeting. Use saved values,
shared skeletons during loading, and an unavailable dash on failure. Follow with
one pale-blue learning card: continue an unfinished published enrolled course,
start an unstarted course, review a completed course, or browse lessons when
there is no enrollment. Never invent a lesson title or progress value. Course
links open the existing course journey, which determines the next available lesson.
Keep ASignLearn and ASignLive explanations and working links below this card;
course enrollment remains on the learning pages. Errors include a retry action.

Reuse the transparent two-person decorative artwork with empty alt text and
reserved dimensions. Remove image borders, backgrounds and shadows, and softly
fade its bottom torso edge into the panel using a CSS mask. This supersedes a
hard rectangular illustration edge. Retain character outlines. Hide the Overview
artwork on small screens and stack feature cards; stats use a two-column grid.
The illustration is decorative, not an instructional signing demonstration.

## Overview readability, lesson details and softer artwork

Status: Pending consistency review | Added: 8 December 2026
Source: Xian correction of the implemented Overview against the approved sample
Scope: learner Overview learning card; shared Overview/auth decorative artwork
Supersedes: generic progress-only card, strongly outlined artwork and bottom CSS fade

Emphasize the real course title at 30–40px semibold, next lesson number/title
at 17–18px semibold and supporting copy at 16px with readable navy-grey contrast.
Keep course completion counts subordinate and retain all four stats. Select the
first available unfinished lesson from the saved ordered course hierarchy; link
the primary action directly to that lesson. Completed courses may offer an
available lesson for review. Fall back to the course journey when no lesson is
available. Do not invent lesson names or bypass availability.

Use the softer flat cartoon artwork with subtle colored outlines and a clean
transparent silhouette on Overview and authentication. A fade of the old graphic
is not a substitute for the softer artwork. Layer two pale blue cloud shapes
behind the Overview people, confined to the artwork side of the card; keep text
on an uncluttered pale-blue field. Clouds are decorative, aria-hidden, static and
non-interactive. This is an explicit approved exception to the general avoidance
of decorative backgrounds. On mobile, hide the artwork and clouds together.

### Overview illustration anchoring

Status: Pending consistency review | Added: 8 December 2026
Source: Xian correction of the floating Overview illustration
Supersedes: inline bottom-aligned image placement in the Overview art region

Anchor the people absolutely to the bottom-right of the learning card's art
region. Offset the image downward by 4% of its own height to absorb transparent
asset clearance and let the card clip the lower torso edge. Keep faces and hands
visible, with the blue clouds behind them. Do not apply this crop to auth artwork.

### Approved duo asset and full illustration fit

Status: Pending consistency review | Added: 8 December 2026
Source: Xian approval of the cleaned cartoon duo with corrected hands and yellow rays
Scope: Overview learning card and shared authentication artwork
Supersedes: earlier soft mascot asset and 4% downward crop offset

Use welcome-duo-approved.png, the exact approved transparent illustration with
the straight bottom crop and three yellow accents. The Overview card has a
420px minimum height on desktop. Contain the complete artwork within its region,
align it to the bottom, and remove the old downward transform. Keep the blue
clouds behind it. Authentication displays the full illustration within its panel
width, without negative margins. Mobile continues to hide decorative artwork.

### Approved illustration bottom clearance

Status: Pending consistency review | Added: 8 December 2026
Source: Xian correction of the remaining gap below the Overview illustration
Supersedes: zero transform for the approved Overview illustration

The approved 1024px artwork has 6px of transparent lower clearance. Translate
the Overview image down by 0.7% of its rendered height to absorb that clearance
and subpixel rounding. Keep the 420px card and full-image containment; do not
reintroduce the larger 4% torso crop. Authentication artwork remains unchanged.

### Friendly Overview statistics

Status: Pending consistency review | Added: 8 December 2026
Source: Xian approval of the illustrated stat-card sample with gold Learning XP
Scope: four learner Overview statistics
Supersedes: plain bordered Overview metric tiles and the sample purple XP icon

Retain real enrolled-course, completed-lesson, XP and streak values, with shared
skeletons during loading and unavailable values on errors. Add the heading Your
learning so far. Use squircle cards with alternating pale blue and white surfaces,
soft borders, a prominent navy number, a semibold label and brief supporting copy.
Supporting copy must reflect zero versus existing progress rather than showing
first-course prompts to enrolled learners. Show day or days beside the streak.

Use modest decorative filled SVG illustrations: blue book for courses, green
checklist for completed lessons, gold sparkles for XP and orange/gold flame for
streak. These specific approved illustrations are an exception to the general
avoidance of repeated decorative stat icons. Keep color on the icons and preserve
navy figures and labels; do not make the card backgrounds a rainbow. Icons are
aria-hidden and static. Four cards become a two-column grid on mobile, with
wrapping values and labels, consistent spacing and no horizontal overflow.

### Illustrated learning destination cards

Status: Pending consistency review | Added: 8 December 2026
Source: Xian approval of the Two ways to learn redesign sample
Scope: learner Overview ASignLearn and ASignLive destination cards
Supersedes: plain outlined cards with small book and camera line icons

Use a soft blue ASignLearn card with a decorative stepping-stone path and book,
and a soft cream ASignLive card with a decorative camera/laptop illustration.
Keep headings navy, brief readable descriptions and working workspace links.
ASignLearn uses the primary Explore lessons button; ASignLive uses the shared
outlined Open ASignLive button. Buttons follow the existing squircle, focus,
hover and minimum target rules. Do not add pills or duplicate navigation rows.
Illustrations have empty alt text, reserved dimensions and no interactive role.
They represent features, not actual learner completion or an instructional sign.

Keep text and illustration in separate columns when space permits. Stack cards
before either column becomes cramped; small mobile screens may place artwork
below the copy. Preserve the whole illustration and avoid horizontal overflow.

### Focused ASignLive workspace

Status: Pending consistency review | Added: 8 December 2026
Source: Xian approval of the ASignLive cleanup plan and circular processing state
Scope: public and learner workspace ASignLive pages
Supersedes: expanded recognition pipeline, long introductory banner and separate history panel

Lead with ASignLive and a short description. Use a large camera area beside a
Your text panel, with Current sign below and Recognition details collapsed by
default. Move detailed timing, supported vocabulary and limitations into How to
use. Keep concise signing steps, local-camera privacy and scope information
visible. Use the finalized cartoon duo for the camera-off decorative illustration;
remove it when the live feed begins. Preserve camera permission and failure states,
stop/restart controls, hand overlay, sound and recognition retry.

During an outstanding word or sentence suggestion request show a circular spinner
with a descriptive Processing label. Keep completed text readable and show any
provisional word/letters separately. Model initialization has its own loading
indicator. Do not spin while simply idle, or after a worker failure/response.
Respect reduced motion and announce processing with a polite status. Keep clear,
read-aloud and stop-speaking controls, and retain raw letters, suggestions,
confidence, word/sentence comparisons and session history inside Recognition details.
No recognition, pause timing, grading or model behaviour changes are implied.
Stack camera and output on narrow screens, use shared squircle and focus tokens,
and retain readable descriptions and 44px controls.

### Soft shared illustration style

Status: Pending consistency review | Added: 8 December 2026
Source: Xian's approved cartoon duo and correction of the heavy Practice illustration
Scope: new decorative illustrations, including Practice artwork
Supersedes: thick navy contours, strong shadows and glossy highlights in Practice samples

Match the approved duo's friendly, softly shaded cartoon finish. Use rounded
forms, restrained thin outlines, gentle tonal shading, blue and warm cream, and
small yellow accent strokes. Avoid heavy dark contours, hard drop shadows,
glossy or realistic rendering, and oversaturated highlights. Keep the artwork
readable at its actual display size. Use clean transparent backgrounds for
standalone assets; exclude colored halos or leftover background pixels.
This records the visual direction, not approval of every generated variation.

### Authoritative illustration reference for all website graphics

Status: Pending consistency review | Added: 8 December 2026
Source: Xian's explicit instruction to use the uploaded cartoon duo for every website graphic
Scope: all future generated decorative illustrations across the website
Supersedes: interpretations of soft as pastel, washed-out, heavily outlined or airbrushed

Use the user-uploaded transparent cartoon duo with golden accents as the visual
style reference for every new website illustration. The approved local counterpart
is client/public/branding/welcome-duo-approved.png. Supply the actual reference
image when generating artwork; a written description alone is insufficient for
maintaining consistency. Preserve subject-specific compositions while matching
the reference's rendering, palette strength and level of detail.

Use confident solid blue, warm cream and natural warm skin colors, rounded
friendly forms, simple restrained tonal shadows, and minimal outer outlines.
Define volume through a small number of color shapes rather than glossy lighting,
blurred gradients or heavy borders. Soft means gentle forms and shading, not
faded colors. Small golden accent strokes may echo the reference where useful.
Keep hands anatomically coherent and clean up transparent edges without halos
or stray pixels. Decorative drawings do not replace verified instructional sign
photos or videos. Compare generated samples directly against the duo before
presenting them as consistent. The existing Practice samples remain proposals;
they are not the master reference and are not automatically approved by this rule.

### Practice review layout and artwork

Status: Pending consistency review | Added: 8 December 2026
Source: Xian approval of the Practice sample and supplied lesson-book reference
Scope: learner and guest Practice welcome, round and completion screens

Use one welcoming pale-blue practice card with a clear Start practice action,
brief completed-lesson review copy, and one quiet heart-rule line. Explain
that finishing with three correct answers restores one heart only when the
learner has fewer than three hearts. Preserve the current practice rules and
answer-submission behavior; do not invent XP rewards, modes or statistics.
During a round, emphasize actual correct-answer progress, large centered sign
media and comfortably sized answer choices. Preserve complete media frames,
existing playback and preview behavior, and clear feedback and retry states.
Provide a completion state showing the actual heart-restoration outcome and a
clear route back to learning. Explain the completed-lesson prerequisite when
no practice content is available. Retain existing workspace navigation, omit
decorative heading pills, and use shared squircle, border, focus and target rules.

The decorative asset uses one closed blue lesson book behind three cream
rounded review cards in a gentle fan. Follow the supplied reference: front cover
faces the viewer, spine is on the left, cream page block is on the right, and all
edges share one consistent perspective. Avoid doubled covers and contradictory
page edges. Cards depict simple, anatomically coherent hand illustrations;
they are decoration rather than authoritative teaching media. Retain small
yellow accent rays and the soft shared illustration finish. Reserve dimensions,
use empty alt text, keep artwork secondary to the action, and adapt it on narrow
screens without cropping meaningful content or creating overflow.

#### Practice implementation alignment

Status: Pending consistency review | Added: 8 December 2026
Source: Xian approval of the Practice page sample and request to implement it
Scope: `Practice.jsx` and `Practice.css`
Supersedes: the plain Practice start button and unstructured round panel

Keep the existing workspace shell, Outfit/DM Sans typography and shared color,
radius, button and focus tokens. The approved pale-blue illustrated invitation
is an intentional learning-interface choice. Keep it
when applying general app-screen guidance; do not replace the approved composition
with an analytics-style page. Use flat fills rather than the mockup's gradients.
Stack the welcome copy/artwork on phones. Keep the start
action before the decorative artwork in reading order.

Use the exact generated lesson-book asset at
`client/public/branding/practice-review-book.png`, with reserved 1312 × 1199
dimensions and an empty alt attribute. Hide an unavailable decorative image and
collapse its column instead of showing a broken image or substitute artwork.
The exact user-supplied graphic is installed at that path with its original
transparency and bytes preserved.

Round loading uses the shared Skeleton primitives with the same round, progress,
media and answer layout. Keep the current question visible and disable answers
while submitting. Show actual correct-answer progress and server-confirmed heart
restoration, with explicit copy when no heart was restored. Preserve submission
IDs on retries, existing API paths, media playback, grading and guest isolation.
Move focus to the question/completion heading when the stage changes, and announce
feedback and errors accessibly. This implementation has not finalized the pending
compiled visual consistency review.

#### Compact Practice welcome

Status: Pending consistency review | Added: 8 December 2026
Source: Xian's request to declutter the page and supplied final book graphic
Scope: Practice welcome screen; round and reward rules remain unchanged
Supersedes: the separate motivational heading/subtitle, numbered three-step
guide, repeated heart reminder panel and prerequisite footer on the welcome screen

Use one pale-blue invitation with a single H1, Practice your signs, one short
completed-lesson review sentence, Start practice, and one understated line saying
that three correct answers restore one heart only when below three hearts. Show
the supplied book graphic at up to 280px wide on desktop and 180px on phones,
fully contained. Preserve the back link and existing workspace navigation. Show
the prerequisite explanation in the unavailable-content error state instead of
repeating it on every visit. Avoid additional panels or introductory headings.

Practice prerequisite message (Pending consistency review | 8 December 2026 |
Source: Xian): when Start practice has no eligible review content, say "Answer
the exercises and complete a lesson first to get practice questions." Use
the universal error dialog. This replaces raw practice_unavailable error text and
the earlier technical multiple-choice/true-or-false prerequisite wording;
eligibility and grading rules remain unchanged.

Practice error presentation (Pending consistency review | 8 December 2026 |
Source: Xian): use the universal error dialog for all failed Practice requests;
remove the duplicate banner above the invitation. Prerequisite failures explain
the lesson exercise requirement; recoverable failures offer the dialog's Try
again action with the original submission ID. This supersedes the inline error
panel and its Go to lessons link; Back to learning remains available on the page.
