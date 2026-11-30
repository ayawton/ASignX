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
  `--radius-panel` / `--radius-control` / `--radius-detail`, circular shapes for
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
