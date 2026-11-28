# ASignX design system

This is the implementation reference for future ASignX interface work. Keep these
decisions consistent across new screens. Extend shared components before creating
a competing visual style. The user approved the blue-and-white achievement gallery
direction on 27 November 2026.

## Foundations

Tokens live in `client/src/studio.css`. Use their variables instead of introducing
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

Use Outfit for headings and DM Sans for body text, labels, and controls. Keep the
existing logo assets. App titles are about 28–32px; body copy is 14–16px; metadata
is 12–13px. Check actual contrast on the surface used.

Use white panels, restrained pale blue fills, and quiet 1px borders.
Squircle corners are the system-wide default for new and existing buttons, inputs,
dropdowns, cards, panels, and dialogs. Reuse `client/src/shape-tokens.css`:
`--radius-control` (12px) for controls, `--radius-panel` (20px) for larger containers,
and `--radius-detail` (8px) for small nested details. Use `corner-shape: squircle`
with these radii; browsers without support retain the rounded-square fallback.
Preserve intentional circles (avatars, status dots, badge artwork), thin progress
tracks, and structural flush edges. Do not turn everyday controls into pills.
Do not introduce gradients, glass, glows, ornamental KPI tiles, or heavy shadows.
The interface chrome stays blue and neutral; semantic badges may use their own
documented category palette.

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
  Previous/Next controls. Search/status changes reset the page; view changes keep it.
- Pagination uses 44px squircle arrow and numbered buttons. Always expose first,
  current, and last pages; show immediate neighbors on desktop and more pages near
  either end. Show every page when there are five or fewer. Separate skipped ranges
  with noninteractive ellipses. Phones may omit neighbors to stay compact. Use
  `Pagination` across Gallery, List, and each By type group; mark the current button
  with `aria-current="page"`. Preserve accessible arrow names and result counts.
- Dropdowns and input fields share hover, focus, disabled, and invalid states in
  `client/src/form-states.css`, including borders, backgrounds and focus outlines.
  Error outlines stay red on focus and disabled fields do not gain hover styling.
  Shared field rings use `:focus`, not only `:focus-visible`: native selects must
  show the same ring when clicked as text inputs do. Load shared field states after
  page styles so page-specific input rules cannot split their appearance.
- Board view was intentionally removed. Do not reintroduce it without a new need.
- Keep keyboard focus visible, touch controls at least 44px tall, and disabled text
  readable. Tabs support arrow keys. Provide loading, empty, retry, and error states.
- Motion is brief feedback. Respect reduced-motion preferences. Never hide content
  behind an entrance animation.

### Scrolling workspaces and course import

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
scrollbar. Each action footer stays at the viewport bottom while its card is in
view and stops at that card's boundaries. Align footer actions to the right and
reserve the left for a downward arrow that appears only while more content remains
below the visible area. Card cues track document content only: unread text inside
the independently scrollable textarea must not keep the card arrow visible.
Show the fade above the footer only while that cue is active, in one vertical
direction: transparent at the top and white at the bottom. Extend it across the
full card interior width, including the left and right padding;
keep it pointer-transparent and leave space before the footer so final content is
readable. Extend footers horizontally through card padding while preserving the
action inset. Keep the bottom inset so neither the footer nor fade covers the
bottom border or corners. Set both cards' margins, padding and heading
metrics explicitly so inherited panel spacing cannot lower one card. This is
an approved exception to the decorative-gradient restriction. The course editor outline also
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

| Tier | Shape |
| --- | --- |
| Starter | Circle |
| Growing | Shield |
| Advanced | Hexagon |
| Mastery | Ornate seal |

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

The 128 recipes per category/tier give 3,072 category/tier/recipe combinations.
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
Videos play on demand, one at a time, with playback controls separate from answer
selection. Use neutral numbered video labels in learner views. Desktop video choices
use two columns; phones stack them. Preserve the shared squircle tokens and field
interaction styles. Camera spelling shows a wrapping row of letter cells, marks the
current letter and captured letters, and offers explicit submission after capture.
Authoring previews do not create graded attempts or request camera permission.
