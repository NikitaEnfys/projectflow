# ProjectFlow

ProjectFlow is a web-based project management and collaboration application for small teams, agencies and client-based projects.

The system supports organizations, clients, projects, milestones, Kanban-based task management, role-based access control, comments, approval workflows, activity logging and secure task attachments. Internal team members and external clients can use the same application while the backend enforces project-, task- and visibility-specific permissions.

## Main features

- organization and membership management;
- OWNER, ADMIN, PROJECT_MANAGER, MEMBER, CONTRACTOR and CLIENT roles;
- client and client-contact management;
- project-specific client access;
- project and milestone management;
- Kanban task workflow;
- task assignment and status transitions;
- internal and client-visible comments;
- configurable task approval workflow;
- activity log;
- secure task attachments;
- private Supabase Storage integration;
- demo dataset and role-specific demo accounts;
- unit, security-policy and PostgreSQL integration tests.

## Architecture

```text
projectflow/
├── apps/
│   ├── web/        Next.js frontend
│   └── api/        Next.js API
├── packages/
│   └── contracts/  shared contracts
├── scripts/
├── supabase/      Local Supabase configuration
├── dokumentacio/
├── package.json
└── package-lock.json
```

Main request path:

```text
Browser
   ↓
Next.js Web
   ↓ HTTP
ProjectFlow API
   ↓
Service / permission layer
   ↓
Repository / Prisma
   ↓
PostgreSQL
```

Authentication uses Supabase Auth. ProjectFlow creates its own signed application session token and stores it in an HttpOnly cookie.

Task attachments are validated by the API and stored in a private Supabase Storage bucket. Attachment metadata is stored in PostgreSQL.

## Technology stack

- TypeScript
- Next.js
- React
- Prisma
- PostgreSQL
- Supabase Auth
- Supabase Storage
- Vitest
- ESLint
- Nodemailer

## Requirements

- Git (or download the repository as a ZIP)
- Node.js 22.12 or newer within the Node.js 22 LTS line, and npm
- Docker Desktop on Windows/macOS, or Docker Engine on Linux, for the local Supabase CLI
- Internet access for the first dependency and Docker image downloads

The recommended evaluation/development setup uses a local Supabase stack
(PostgreSQL 17, Auth, Storage and a test mailbox), without a Supabase account,
a hosted database, or the author's credentials. Allow sufficient free disk space
for the Docker images and approximately 7 GB of RAM for the Supabase services.

## Quick start: local installation

### 1. Clone and install dependencies

Use a **fresh clone** in a separate directory if you already have a cloud-connected
ProjectFlow checkout. This protects your existing environment files and data.

```bash
git clone https://github.com/NikitaEnfys/projectflow.git
cd projectflow
npm ci
```

Open a fresh terminal without exported cloud/database/SMTP environment variables.
Start Docker Desktop (or the Docker daemon) before continuing. Run every command
below from the repository root. No Supabase login or project linking is required.

### 2. Start local Supabase and configure ProjectFlow

```bash
npm run local:start
npm run local:configure
```

The first command downloads and starts the local services, using the Supabase CLI
version pinned in `package.json` and the checked-in `supabase/config.toml`.
The second reads **local** Supabase credentials from the CLI status output and
creates `apps/api/.env` and `apps/web/.env`. It generates a random session secret
and a local demo password, sets up SMTP to the test mailbox and refuses to
overwrite existing environment files or use non-local database/API endpoints.

If it reports an existing environment file, do not delete your hosted
configuration. Use a fresh clone, or move those files to a secure backup before
configuring the local stack. The generator is intended for first-time setup only;
do not re-run it if the local env files already work.

### 3. Initialize the application schema and private file bucket

```bash
npm run db:generate
npm run db:migrate
npm run local:storage
```

Prisma is the source of truth for the application schema. The Supabase CLI does
not manage the application migrations or SQL seed data in this configuration.
The Storage command applies the private bucket declared in
`supabase/config.toml` (10 MiB size limit and the existing MIME allowlist).
If needed, the existing `npm run storage:bootstrap` can verify/update the bucket
after the local environment is configured.

### 4. Launch ProjectFlow

```bash
npm run dev
```

Open **http://localhost:3000** in a browser. Use `localhost` rather than mixing it
with `127.0.0.1` for the application web pages, so the session cookie and origin
checks work consistently.

| Local service | URL / port |
| --- | --- |
| ProjectFlow web | http://localhost:3000 |
| ProjectFlow API | http://localhost:3001 |
| Supabase API | http://127.0.0.1:54321 |
| PostgreSQL | 127.0.0.1:54322 |
| Supabase Studio | http://localhost:54323 |
| Mailpit (captured emails) | http://localhost:54324 |
| Mailpit SMTP | 127.0.0.1:54325 |

Register a local account with a new password. Email confirmation is disabled
**only for this local demo configuration**, so registration does not require
a real inbox. Invitations are delivered to Mailpit, not to real recipients.
Open invitation links from Mailpit to test the invitation flow.

### 5. Optional: load demonstration data and role-specific accounts

1. Register the account `owner@example.com` in the application, using a password
   you choose. This creates the business User that the existing seed script needs.
   If a different address was used, edit `DEMO_OWNER_EMAIL` in `apps/api/.env` to match.
2. Keep the development server running; open a second fresh terminal in the
   repository root. Verify that `DATABASE_URL` and `SUPABASE_URL` in
   `apps/api/.env` point to the local stack and that no cloud variables are exported.
3. Run the existing scripts in this order:

```bash
npm run demo:seed
npm run demo:auth:provision
```

The seed script creates a sample organization, projects, tasks, approvals and
role memberships. **Run it only against a disposable local demo database.** It
resets the existing demo dataset before seeding.

The owner logs in with the password chosen during registration. The following
five accounts use the generated `DEMO_AUTH_PASSWORD` in `apps/api/.env`:

| Role | Email |
| --- | --- |
| OWNER | owner@example.com (or your chosen registered owner email) |
| ADMIN | demo.admin@projectflow.demo |
| PROJECT_MANAGER | demo.pm@projectflow.demo |
| MEMBER | demo.member@projectflow.demo |
| CONTRACTOR | demo.contractor@projectflow.demo |
| CLIENT | demo.client@projectflow.demo |

Log out between roles. No demo passwords or real hosted credentials are committed
to the repository. Demo cleanup is available with `npm run demo:auth:cleanup`
followed by `npm run demo:reset` (removes demo records; never run it on a live
database or a hosted project).

### Stop and restart

Stop ProjectFlow with Ctrl+C, then:

```bash
npm run local:stop
```

On subsequent runs:

```bash
npm run local:start
npm run dev
```

The usual stop/start preserves local data and configuration. Do not use
`supabase db reset`, Docker volume removal, or `supabase stop --no-backup`
unless you intentionally want to discard local data; run the schema and demo
initialization again after a destructive reset. Stop another stack if the
configured ports are already in use.

To check the environment:

```bash
npm run local:status
npm run test:local-config
```

`local:status` may display local API keys; do not share its full output publicly.
If migration fails, verify that the local services are running, the environment
is configured, and the database URL is local. If ports 3000/3001 or 54320–54325
are in use, stop the conflicting processes before starting. Docker/port/network
troubleshooting may vary by operating system.

### Manual local configuration (alternative)

If the setup helper cannot run on your platform, start the local CLI and obtain
the actual local connection values:

```bash
npm run local:start
npm run local:supabase -- status -o env
```

Copy `apps/api/.env.example` to `apps/api/.env` and
`apps/web/.env.example` to `apps/web/.env` (only in a fresh clone). Set:

- `DATABASE_URL` to `DB_URL` from the status output.
- `SUPABASE_URL` to `API_URL` from the status output.
- `SUPABASE_PUBLISHABLE_KEY` to `PUBLISHABLE_KEY` (or `ANON_KEY`).
- `SUPABASE_SECRET_KEY` to `SECRET_KEY` (or `SERVICE_ROLE_KEY`).
- `SESSION_SECRET` to a new random value (generate one locally with
  `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`).
- For local invitations: `EMAIL_PROVIDER=smtp`, `SMTP_HOST=127.0.0.1`,
  `SMTP_PORT=54325`, `SMTP_SECURE=false`, `SMTP_ALLOW_NO_AUTH=true`,
  `SMTP_FROM="ProjectFlow <noreply@projectflow.demo>"`.
- For optional demo data: `DEMO_OWNER_EMAIL=owner@example.com` and choose a
  `DEMO_AUTH_PASSWORD` of at least 10 characters.

Keep the web/API URLs from the templates at `http://localhost:3000`
and `http://localhost:3001`. Proceed with step 3 above.

## Hosted Supabase (alternative)

For a separate hosted deployment, create your own Supabase project and configure
Auth/Storage and a PostgreSQL connection. Use a **different checkout or securely
managed environment** from the local demo. Never commit real credentials.

1. Copy the existing `apps/api/.env.example` and `apps/web/.env.example`
   to the corresponding `.env` files; fill in your own database URL, Supabase
   URL/keys, a random session secret and your application URLs. Set the hosted
   Auth redirect allowlist to include the API callback endpoint. Configure
   authenticated SMTP if you need real emails.
2. Run `npm ci`, `npm run db:generate` and `npm run db:migrate` in that order.
3. Run `npm run storage:bootstrap` to initialize the private bucket during
   development. The bootstrap script deliberately refuses production NODE_ENV.
4. Run `npm run dev` for development.

The local CLI configuration is for a trusted development computer only. It
does not change your hosted project's settings. Do not expose the local stack
or its default development credentials to a public network, and do not use
the local test SMTP or disabled email confirmation settings for production.

## Tests

```bash
npm run test:local-config
npm test
npm run test:integration
npm run lint
npm run build
```

Integration tests require a **dedicated disposable PostgreSQL test database**.
Set `TEST_DATABASE_URL` following `apps/api/.env.test.example`; do not point
integration tests at your running demo database or hosted production database.
The config-helper tests run independently of Docker or Supabase.

## References

- [Supabase CLI setup](https://supabase.com/docs/guides/local-development/cli/getting-started)
- [Local configuration reference](https://supabase.com/docs/guides/local-development/cli/config)
- [Supabase CLI v3.7.0 release](https://github.com/supabase/cli/releases/tag/v3.7.0)

## Security

Implemented baseline controls include:

- server-side authorization;
- project-specific client access;
- HMAC-signed application sessions;
- HttpOnly, SameSite and production Secure session cookies;
- request-origin and Fetch Metadata checks;
- CORS allowlisting;
- baseline security headers;
- login/account throttling;
- generic authentication error responses;
- private attachment storage;
- extension, MIME, content-signature and size validation;
- serializable approval transactions with retry on write conflicts;
- API data minimization.

This is a thesis/demo application, not a completed production SaaS. Distributed rate limiting, malware scanning, CSP tuning, HSTS deployment, session revocation, secret rotation and external penetration testing remain future work.
