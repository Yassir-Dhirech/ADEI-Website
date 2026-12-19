# ADEI Website — ENSA Fès

Official full-stack platform for **ADEI** (*Association des Étudiants Ingénieurs* — ENSA Fès):
- **Frontend:** Vite 8 + React 19 + TypeScript + Tailwind CSS v4 + Base UI/shadcn components (`frontend/` on port `3000`)
- **Backend:** Express + Sequelize ORM + TypeScript (`server/` on port `5001`; CI uses Node.js 20)
- **Cloud Database:** Neon PostgreSQL (`DATABASE_URL` for runtime; production migrations require a separate direct `MIGRATION_DATABASE_URL`) & local PostgreSQL 16 (`5432`)
- **Cloud Hosting:** Vercel SPA (`frontend/`) + separate Vercel Serverless API (`server/api/index.ts`). The frontend calls the API through `VITE_API_URL`; the frontend deployment does not proxy general `/api/*` requests.
- **Object Storage:** Cloudinary in production and local disk in development. New event images and documents stay private until approval; production event uploads fail closed if Cloudinary is unavailable.
- **Security:** Consent and privacy notices on personal-data forms, HMAC-SHA256 OTP protection, database-backed rate limits, Zod validation, private pending-event attachments, CSV formula-injection mitigation, and administrative audit logging

> **Data status:** The database still contains demonstration/mock records. Cleanup is deferred until the platform work is complete. The plan is to preserve the filières, remove the other demo records, then add verified data. Do not run demo seed or cleanup commands against production.

---

## 🗺️ System Architecture

```
[ Client Browser ]
        │
        ├── (Dev: http://localhost:3000 / Prod: Vercel SPA)
        ▼
[ Frontend SPA (React 19 + Vite + Tailwind v4 + Three.js intro) ]
        │
        │  HTTP/JSON to VITE_API_URL + httpOnly session cookie
        ▼
[ Express API Engine (Node.js 20 + TypeScript) ]
   ├── Middleware: CORS, RateLimit, Express req.ip, Zod validation, Auth Cookie
   ├── Business Logic & Services (OTP HMAC-SHA256, Cloudinary Storage, Audit Log)
   └── Sequelize ORM 6 (TypeScript Models & Migrations)
        │
        ├── (Database Connection Pooling / Direct DDL)
        ▼
[ Neon-managed PostgreSQL ]
   ├── Versioned migrations tracked in SequelizeMeta
   ├── Partial Unique Indexes (Student & Guest Registrations)
   ├── Distributed Rate-Limit Counters (rate_limits)
   └── Administrative Audit Trail (audit_logs table with actor snapshots)
```

The introduction tunnel is loaded on demand. It currently uses the seven hero WebP images listed in `frontend/src/components/common/SiteIntro.tsx`; replace those paths when real ADEI photos are ready. The intro is not an automatic redirect: the visitor enters by double-clicking, scrolling, swiping, or using Enter/Space; Escape skips it. It is suppressed for reduced-motion preferences, data-saving mode, browsers without WebGL, and admin/unsubscribe routes. It appears once per browser session.

The current intro implementation is being developed on the active branch. It becomes part of the deployed site only after the branch is merged and deployed.

---

## 🚀 Quick Start (Local Development)

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (version 20 or higher)
- [npm](https://www.npmjs.com/) (version 10 or higher)
- [Git](https://git-scm.com/)
- Access to a PostgreSQL database (local instance or cloud Neon connection string)

### 2. Configure Environment Variables
Copy `server/.env.example` to `server/.env` for the local API. Copy the root `.env.example` to `.env` when using Docker Compose:

```bash
# In Bash / macOS / Linux:
cp server/.env.example server/.env
cp .env.example .env # optional, Docker Compose only

# In PowerShell (Windows):
Copy-Item server/.env.example server/.env
Copy-Item .env.example .env # optional, Docker Compose only
```

Key variables to configure in `server/.env`:
```ini
NODE_ENV=development
PORT=5001
DB_DIALECT=postgres
JWT_SECRET=replace_with_a_random_secret_of_at_least_32_characters
CORS_ORIGINS=http://localhost:3000

# Local PostgreSQL (use the credentials for your local database):
DB_HOST=localhost
DB_PORT=5432
DB_USER=adei_pg_user
DB_PASSWORD=your_local_database_password
DB_NAME=adei_pg

# Object Storage (Cloudinary in production, local in dev):
STORAGE_PROVIDER=local
```

For Vercel, set `VITE_API_URL` in the frontend project to the matching API origin. Configure backend secrets only in the API project's environment. See [docs/RUNBOOK.md](docs/RUNBOOK.md).

### 3. Install Dependencies
```bash
# Install backend dependencies
npm --prefix server install

# Install frontend dependencies
npm --prefix frontend install
```

### 4. Database Migrations & Initial Administrator
Run pending versioned migrations to build or update the schema:
```bash
npm --prefix server run migrate
```

Initialize the administrator account using credentials defined in your `.env` (or pass `-- --reset` to force-reset an existing administrator):
```bash
npm --prefix server run create-admin
```

*(Optional, local/demo databases only)* Seed sample campus data:
```bash
# Populate demo data
npm --prefix server run seed:demo

# Clear demo records handled by the seed script; inspect the script first
npm --prefix server run seed:clear
```

Never use these seed commands against production. The planned production cleanup is a separate, deliberate task; back up first and preserve filières.

### 5. Start Development Servers
Start the backend and frontend concurrently:

```bash
# Terminal 1: Backend API (runs on http://localhost:5001 with hot-reload)
npm --prefix server run dev

# Terminal 2: Frontend SPA (runs on http://localhost:3000 with Vite HMR)
npm --prefix frontend run dev
```

---

## 🐳 Containerized Setup (Docker Compose)

If you prefer running everything in isolated Docker containers:

1. **Start all services:**
   ```bash
   docker compose up --build
   ```
2. **Apply migrations inside the container:**
   ```bash
   docker compose exec api npm run migrate
   ```
3. **Initialize the administrator:**
   ```bash
   docker compose exec api npm run create-admin
   ```
4. **Optional: seed demo data in a local database only:**
   ```bash
   docker compose exec api npm run seed:demo
   ```

---

## 🔒 Security, Compliance & Governance Architecture

| Mechanism | Implementation Detail | Location |
| :--- | :--- | :--- |
| **Privacy notices and consent** | Personal-data forms include notice/consent flows. Review the live policy and operational practices before making a legal-compliance claim. | [frontend/src/pages/RegisterPage.tsx](frontend/src/pages/RegisterPage.tsx), [frontend/src/pages/NewsPage.tsx](frontend/src/pages/NewsPage.tsx), [frontend/src/pages/ClubsPage.tsx](frontend/src/pages/ClubsPage.tsx) |
| **Admin-reviewed profile changes** | Students can submit changes to their display name, phone, filière, and class. Only an admin can approve and apply them; pending requests are rate-limited, constrained to one per student, and decisions are recorded in the audit log. Email and account roles are intentionally excluded from this self-service flow. | [frontend/src/pages/ProfilePage.tsx](frontend/src/pages/ProfilePage.tsx), [server/services/profileChangeRequests.service.ts](server/services/profileChangeRequests.service.ts), [server/migrations/20261216010000-create-profile-change-requests.js](server/migrations/20261216010000-create-profile-change-requests.js) |
| **Serverless Rate Limiting** | PostgreSQL-backed `express-rate-limit` store using atomic `INSERT ... ON CONFLICT DO UPDATE` on `rate_limits`, preventing cold-start resets on Vercel. | [server/middleware/rateLimiter.ts](server/middleware/rateLimiter.ts) |
| **OTP Brute-Force Defense** | HMAC-SHA256 salted hashing (`JWT_SECRET`), 5-minute expiration, and 5-attempt brute-force lockout counter in database. | [server/services/otp.service.ts](server/services/otp.service.ts) |
| **Dual-Track Event RSVPs** | Partial unique PostgreSQL indexes preventing duplicate RSVPs for students and guests: `(eventId, userId) WHERE userId IS NOT NULL` and `(eventId, guestEmail) WHERE userId IS NULL`. | [server/migrations/20261126020000-event-registrations-and-organizers.js](server/migrations/20261126020000-event-registrations-and-organizers.js) |
| **CSV Formula Injection Defense** | RFC 4180 sanitizer escaping cells starting with `=`, `+`, `-`, `@`, `\t` with `'` to neutralize DDE formula execution in Excel. | [frontend/src/lib/csv.ts](frontend/src/lib/csv.ts) |
| **Institutional Audit Trail** | `audit_logs` tracks sensitive administrative actions. Critical governance operations fail if their required audit write fails. | [server/services/audit.service.ts](server/services/audit.service.ts) |
| **Private Event Attachments** | New event images and documents use a controlled API route. Pending-event downloads require an authorized club manager or admin; approved-event downloads are public through the API. Production uploads fail closed without Cloudinary. Existing public URLs are not migrated automatically. | [server/services/storage.service.ts](server/services/storage.service.ts), [server/controllers/events.controller.ts](server/controllers/events.controller.ts) |
| **IP Trust-Proxy Isolation** | Real client IP extracted safely via Express `req.ip` behind reverse proxies without trusting spoofable raw headers. | [server/app.ts](server/app.ts) |
| **Request Validation** | Zod validates declared fields; registration and guest application schemas reject unknown fields. | [server/validators/schemas.ts](server/validators/schemas.ts) |
| **Cookie Authentication** | Session token is stored in an `httpOnly` cookie; production cookie flags and CSRF checks are configured server-side. `httpOnly` reduces token theft but does not make XSS harmless. | [server/middleware/auth.ts](server/middleware/auth.ts), [server/middleware/csrf.ts](server/middleware/csrf.ts) |

---

## 🗄️ Database Migrations Lifecycle

Schema changes are tracked as versioned Sequelize migrations in `server/migrations/`. Whether a migration can be safely rolled back depends on that migration; inspect it and back up before running production rollback commands.

```bash
# Run all pending migrations
npm --prefix server run migrate

# Roll back the most recent migration
npm --prefix server run migrate:undo

# Target Neon Cloud Database directly (always use the direct, non-pooled migration account):
NODE_ENV=production MIGRATION_DATABASE_URL="postgresql://migrator:password@ep-xyz.eu-central-1.aws.neon.tech/neondb?sslmode=require" npm --prefix server run migrate
```
Production migrations refuse to fall back to the runtime `DATABASE_URL`. Keep the real connection URL out of shell history and Git.

The command below uses Bash syntax. For a production migration from Windows, use the documented GitHub Actions workflow so the Neon URL stays in the protected `production` environment secret; do not paste the connection URL into chat, Git, or a shared terminal transcript.

### Database Backup & Disaster Recovery
The local backup script creates a timestamped plain SQL dump in `./backups/` and removes local dumps older than 30 days. It does **not** encrypt backups; protect or encrypt them separately before storing or sharing them. Never commit backup files.
```bash
npm --prefix server run db:backup
```

---

## 🧪 Testing & Verification Suite

The repository includes backend tests, frontend end-to-end tests, linting, type checks, and production builds. Check the latest CI run for the current result; this list does not imply every check is green:

```bash
# Run automated Jest integration & smoke test suite
npm --prefix server test

# Run TypeScript type check on backend
npm --prefix server run typecheck

# Build frontend production bundle with Vite
npm --prefix frontend run build

# Run frontend lint
npm --prefix frontend run lint

# Run frontend browser tests (requires Playwright browsers)
npm --prefix frontend run test:e2e
```

---

## 🌐 Service Endpoints & Ports

| Service | Environment | URL / Port | Details |
| :--- | :--- | :--- | :--- |
| **Frontend (Vite/Docker)** | Local | `http://localhost:3000` | React 19 + Vite HMR |
| **Backend API** | Local Dev | `http://localhost:5001` | Express + TypeScript (`/api/*`) |
| **API Healthcheck** | Local Dev | `http://localhost:5001/health` | Returns API and database connectivity status |
| **Adminer UI** | Local Docker | `http://localhost:8082` | Web SQL Client |
| **PostgreSQL (Local)** | Local Docker | `localhost:5432` | Containerized PostgreSQL 16 |
| **Production Frontend** | Cloud (Vercel) | `https://adei-website.vercel.app` | Vercel SPA |
| **Production API** | Cloud (Vercel) | `https://adei-api-phi.vercel.app` | Vercel Serverless Function; confirm this is still the active API origin and set it as `VITE_API_URL` in the frontend project |
| **Production Database** | Cloud (Neon) | Neon-managed PostgreSQL | Runtime pooling + TLS; database version is managed by Neon |
