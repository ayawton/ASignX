# ASignX project guidance

For interface work, read [docs/Design-System.md](docs/Design-System.md) before editing.
It records the approved website and badge design choices. Reuse the existing tokens,
dashboard shell, shared components, skeleton loading primitives (`client/src/components/Skeleton.jsx`),
and SVG badge renderer. Update that guide when the user approves a new shared design rule.
Every new page or layout update with async data must use the shared `Skeleton`
components (mirroring the real page layout classes) instead of plain `"Loading…"` text.

Mark new or revised shared design rules Pending consistency review, with date,
author/source when known and superseded guidance, following the process in
docs/Design-System.md. Pending rules may be used immediately; the compiled guide
still needs a recorded review for overlaps and contradictions before finalization.

Keep database migrations additive where possible and maintain the schema sources,
data dictionary, and relevant tests alongside database changes. Existing learner
awards and isolated guest-session behavior must be preserved.

Runtime database routes use the shared postgres.js tagged-SQL client. Drizzle is
schema/migration tooling; wrapping that shared client with a runtime ORM adapter
can change its JSON/date codecs and break raw SQL writes. Preserve the native
codecs and the regression test in `server/tests/database-client.test.mjs`.
