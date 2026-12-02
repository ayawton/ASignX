# ASignX

Sign-library image uploads and the shared media viewer are documented in
[Sign library media](docs/Sign-Library-Media.md), including the new additive migration.

The corrected ASignLearn schema and migration/startup instructions are documented in
[the relational transition runbook](docs/ASignLearn-Migration-Runbook.md) and
[the active ER schema](docs/final/Learning-ER-Schema.md). Existing learning content
is archived; the new hierarchy starts empty. Apply the verified migration before
opening the updated connected screens. The old curriculum staging commands are retired.

ASignX uses React/Vite, Express/TypeScript, a private Python/FastAPI recognition
service, and Supabase PostgreSQL, Auth and Storage.

- `client/` — React and Vite user interface
- `server/` — Express API, Drizzle migrations and private recognition service

Shared UI and badge choices are documented in [the design system](docs/Design-System.md).
Badge behavior, database fields, and manuscript wording are documented in the
[achievement reference](docs/final/Achievement-Badges-Manuscript-Reference.md).

The proposed ASignLearn curriculum and exercise behavior, current-source audit,
reward example, and migration mapping are recorded in the
[phase 1 specification](docs/ASignLearn-Phase-1-Specification.md). Confirmed user
decisions and recommendations awaiting review are marked separately.

Try the [navigable phase 2 preview](docs/ASignLearn-Phase-2-Preview.md) with
`npm run dev:learn-preview` from `client/`. It uses isolated sample progress and
does not change real learner or administrator data.

## Development

Install packages separately in `client/` and `server/`:

```bash
npm ci
```

Configure `client/.env.local` and `server/.env` from their `.env.example` files.
Install the Python requirements and private models using
[recognition setup](docs/ASignLive-Recognition.md). Start the client and API in
separate terminals:

```bash
npm run dev
```

Run `npm run recognition` in `server/` in a third terminal. The frontend normally
runs at `http://localhost:5173` and proxies `/api` to Express on port 3000.

## Deployment

Follow [the deployment guide](docs/Deployment.md) for Vercel, Railway Docker
services and Supabase. Follow [server standards](server/README.md) for migrations,
authentication and Storage. Never expose backend credentials or trained models
in browser assets. Camera frames remain transient.
