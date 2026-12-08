# Reference-style Chen diagram

Generated on 8 December 2026 using the chapter 3 schema metadata and verified foreign-key inventory in `docs/reports/ASignX-Chapter3-20261208`.

- 23 application entities plus the external `auth.users` key, 149 attributes, and 37 relationships.
- Green rectangles: entities; pink ovals: attributes; blue diamonds: foreign-key relationships; red labels: endpoint multiplicities. Underlining marks primary-key attributes. Composite primary keys underline every participating attribute.
- Retains junction tables and foreign-key attributes for physical-schema traceability, following the supplied reference. Diamond labels identify FK roles.
- This is a source snapshot, not live database introspection. The runtime recognition service is not represented as persistent recognition tables in this schema.
- Regenerate from the repository root with `node docs/final/Chen-ER-Model-Reference.mjs`.
- SVG supports lossless zoom; PNG is 9000 by 10800 pixels.

The earlier diagram remains available separately.
