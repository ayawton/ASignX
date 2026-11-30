# Admin deletion implementation — 30 November 2026

Course cards place status beside the title, content navigation at the lower left,
and Edit/Delete icons at the lower right. The paired actions use 44px targets and
an 8px gap. The Badge Inspector places Delete beside Edit badge. Both reuse
AppDialog with Cancel first, explicit permanent-effect wording, a busy state and
inline failure feedback. List removal and focus transfer happen after success.

Nested course/cover, graphic-option and authoring card radii derive from their
insets and inner radii. The new shared design rules remain Pending consistency
review in Design-System.md.

## Database and verification

Migration `20261130115624_admin_content_deletion` was applied to the configured
Supabase database. Its readiness check passed. Read-only verification found nine
courses, fourteen achievements, the invalidation column and the expected cascade
constraints. No real record was deleted to exercise the feature.

- All 53 backend tests passed, including guest isolation, award preservation,
  deletion of used/published content, mixed-course practice preservation,
  achievement reference cleanup and transaction rollback after forced failure.
- The full existing client suite and the added deletion state tests passed.
- Client/server production builds passed. Client lint retained seven existing
  warnings; the design skill's changed-component lint reported no failures.
- The design-taste-frontend inspector checked a static fixture rendered from the
  actual CourseCollection and CourseCard components with production CSS at 1440,
  768 and 390px. The final pass had zero failures and one empty-space warning,
  expected for a short isolated fixture without the dashboard shell.
- Explicit design exceptions retained the existing decorative repeated cover
  lettering and the user-approved semantic icon buttons. A tablet-width issue
  found during inspection was fixed by allowing fewer, wider course columns.
- Screenshots showed readable titles and aligned content/Edit/Delete actions.
  The remaining limitation is that the authenticated application dialogs and
  Badge Inspector were not tested through a live browser session. Their state
  transitions were checked automatically. Zen was not used.

## Data effects

Course deletion clears owned content and learner history, so XP and derived
completion/streak totals may decrease. Shared signs, media, accounts, other courses
and previously earned achievements remain. Mixed practice rounds retain unrelated
question history but become unavailable; empty affected rounds are removed.
Previously awarded hearts are not clawed back. Achievement deletion removes that
achievement's earned links and featured-profile references. Neither action grants
browser roles direct database deletion permissions.
