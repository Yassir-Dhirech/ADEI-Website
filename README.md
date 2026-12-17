# ADEI Website — ENSA Fès

Official full-stack platform for **ADEI** (*Association des Étudiants Ingénieurs* — ENSA Fès):
- **Frontend:** Vite 8 + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui (`frontend/` on port `5173` in dev, `3000` in Docker)
- **Backend:** Express + Sequelize ORM + TypeScript (`server/` on port `5001`; CI currently uses Node.js 20)
- **Cloud Database:** Neon PostgreSQL 16 (`DATABASE_URL` for runtime; production migrations require a separate direct `MIGRATION_DATABASE_URL`) & local PostgreSQL (`5432`)
- **Cloud Hosting:** Vercel SPA (Frontend with `/api/*` proxy rewrite) + Vercel Serverless Function (`server/api/index.ts`)
- **Object Storage:** Cloudinary in production and local disk in development. New event images and documents stay private until approval; production event uploads fail closed if Cloudinary is unavailable.
- **Compliance & Security:** Moroccan CNDP Law 09-08, HMAC-SHA256 OTP lockout, partial unique indexes, RFC 4180 CSV sanitization, and institutional immutable audit logging

---

## 🗺️ System Architecture

```
[ Client Browser ]
        │
        ├── (Dev: http://localhost:5173 / Prod: Vercel SPA)
        ▼
[ Frontend SPA (React 19 + Vite + Tailwind v4) ]
        │
        │  /api/* (HTTP/JSON + httpOnly session cookie: credentials: 'include')
        ▼
[ Express API Engine (Node.js 20 + TypeScript) ]
   ├── Middleware: CORS, RateLimit, Express req.ip, Zod validation, Auth Cookie
   ├── Business Logic & Services (OTP HMAC-SHA256, Cloudinary Storage, Audit Log)
   └── Sequelize ORM 6 (TypeScript Models & Migrations)
        │
        ├── (Database Connection Pooling / Direct DDL)
        ▼
[ Neon Serverless PostgreSQL 16 ]
   ├── Versioned migrations tracked in SequelizeMeta
   ├── Partial Unique Indexes (Student & Guest Registrations)
   ├── Distributed Rate-Limit Counters (rate_limits)
   └── Immutable Audit Trail (audit_logs table with actor snapshots)
```

---

## 🚀 Quick Start (Local Development)

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (version 20 or higher)
- [npm](https://www.npmjs.com/) (version 10 or higher)
- [Git](https://git-scm.com/)
- Access to a PostgreSQL database (local instance or cloud Neon connection string)

### 2. Configure Environment Variables
Copy `server/.env.example` to `server/.env`. Copy the root `.env.example` to `.env` only when using Docker Compose:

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
JWT_SECRET=your_super_secret_jwt_key_at_least_32_chars
CORS_ORIGINS=http://localhost:5173,http://localhost:3000

# Database Configuration (Choose one):
# Option A: Direct Neon PostgreSQL connection:
DATABASE_URL=postgresql://user:password@ep-xyz.eu-central-1.aws.neon.tech/neondb?sslmode=require

# Option B: Local PostgreSQL:
DB_HOST=localhost
DB_PORT=5432
DB_USER=adei_pg_user
DB_PASSWORD=change_me_postgres_password
DB_NAME=adei_pg
DB_SSL=false

# Object Storage (Cloudinary in production, local in dev):
STORAGE_PROVIDER=local
```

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

*(Optional)* Seed realistic campus data (articles, events, clubs, executive bureau mandates 2023–2026, partners, and feedbacks):
```bash
# Populate demo data
npm --prefix server run seed:demo

# Clear only demo data (preserves administrator, users, and filières)
npm --prefix server run seed:clear
```

### 5. Start Development Servers
Start the backend and frontend concurrently:

```bash
# Terminal 1: Backend API (runs on http://localhost:5001 with hot-reload)
npm --prefix server run dev

# Terminal 2: Frontend SPA (runs on http://localhost:5173 with Vite HMR)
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
4. **Seed demo data:**
   ```bash
   docker compose exec api npm run seed:demo
   ```

---

## 🔒 Security, Compliance & Governance Architecture

| Mechanism | Implementation Detail | Location |
| :--- | :--- | :--- |
| **CNDP Law 09-08 Compliance** | Mandatory personal data collection consent checkbox and explicit processing notice on both student registration and public guest event forms. | [frontend/src/pages/RegisterPage.tsx](frontend/src/pages/RegisterPage.tsx), [frontend/src/pages/NewsPage.tsx](frontend/src/pages/NewsPage.tsx) |
| **Serverless Rate Limiting** | PostgreSQL-backed `express-rate-limit` store using atomic `INSERT ... ON CONFLICT DO UPDATE` on `rate_limits`, preventing cold-start resets on Vercel. | [server/middleware/rateLimiter.ts](server/middleware/rateLimiter.ts) |
| **OTP Brute-Force Defense** | HMAC-SHA256 salted hashing (`JWT_SECRET`), 5-minute expiration, and 5-attempt brute-force lockout counter in database. | [server/services/otp.service.ts](server/services/otp.service.ts) |
| **Dual-Track Event RSVPs** | Partial unique PostgreSQL indexes preventing duplicate RSVPs for students and guests: `(eventId, userId) WHERE userId IS NOT NULL` and `(eventId, guestEmail) WHERE userId IS NULL`. | [server/migrations/20261126020000-event-registrations-and-organizers.js](server/migrations/20261126020000-event-registrations-and-organizers.js) |
| **CSV Formula Injection Defense** | RFC 4180 sanitizer escaping cells starting with `=`, `+`, `-`, `@`, `\t` with `'` to neutralize DDE formula execution in Excel. | [frontend/src/lib/csv.ts](frontend/src/lib/csv.ts) |
| **Institutional Audit Trail** | `audit_logs` tracks sensitive administrative actions. Critical governance operations fail if their required audit write fails. | [server/services/audit.service.ts](server/services/audit.service.ts) |
| **Private Event Attachments** | New event images and documents use a controlled API route. Pending-event downloads require an authorized club manager or admin; approved-event downloads are public through the API. Production uploads fail closed without Cloudinary. Existing public URLs are not migrated automatically. | [server/services/storage.service.ts](server/services/storage.service.ts), [server/controllers/events.controller.ts](server/controllers/events.controller.ts) |
| **IP Trust-Proxy Isolation** | Real client IP extracted safely via Express `req.ip` behind reverse proxies without trusting spoofable raw headers. | [server/app.ts](server/app.ts) |
| **Request Validation** | Zod validates declared fields; registration and guest application schemas reject unknown fields. | [server/validators/schemas.ts](server/validators/schemas.ts) |
| **Cookie Authentication** | Session token is stored in an `httpOnly` cookie (`SameSite=None; Secure` in production), so frontend JavaScript cannot read the token. XSS can still make requests from an affected page, so output and input protections remain important. | [server/middleware/auth.ts](server/middleware/auth.ts) |

---

## 🗄️ Database Migrations Lifecycle

All schema modifications are tracked as versioned, reversible migrations in `server/migrations/`.

```bash
# Run all pending migrations
npm --prefix server run migrate

# Roll back the most recent migration
npm --prefix server run migrate:undo

# Target Neon Cloud Database directly (always use the direct, non-pooled migration account):
NODE_ENV=production MIGRATION_DATABASE_URL="postgresql://migrator:password@ep-xyz.eu-central-1.aws.neon.tech/neondb?sslmode=require" npm --prefix server run migrate
```
Production migrations refuse to fall back to the runtime `DATABASE_URL`. Keep the real connection URL out of shell history and Git.

### Database Backup & Disaster Recovery
The local backup script creates a timestamped plain SQL dump in `./backups/` and removes local dumps older than 30 days. It does **not** encrypt backups; protect or encrypt them separately before storing or sharing them. Never commit backup files.
```bash
npm --prefix server run db:backup
```

---

## 🧪 Testing & Verification Suite

The repository includes a comprehensive automated testing suite:

```bash
# Run automated Jest integration & smoke test suite
npm --prefix server test

# Run TypeScript type check on backend
npm --prefix server run typecheck

# Build frontend production bundle with Vite
npm --prefix frontend run build
```

---

## 🌐 Service Endpoints & Ports

| Service | Environment | URL / Port | Details |
| :--- | :--- | :--- | :--- |
| **Frontend (Vite Dev)** | Local Native | `http://localhost:5173` | React 19 + Tailwind v4 HMR |
| **Frontend (Docker)** | Local Container | `http://localhost:3000` | Nginx/Vite Container |
| **Backend API** | Local Dev | `http://localhost:5001` | Express + TypeScript (`/api/*`) |
| **API Healthcheck** | Local Dev | `http://localhost:5001/health` | Returns DB connectivity & uptime |
| **Adminer UI** | Local Docker | `http://localhost:8082` | Web SQL Client |
| **PostgreSQL (Local)** | Local Docker | `localhost:5432` | Containerized PostgreSQL 16 |
| **Production Frontend** | Cloud (Vercel) | `https://adei-ensa.vercel.app` | Vercel SPA with `/api/*` rewrite |
| **Production API** | Cloud (Vercel) | `https://adei-api-phi.vercel.app` | Vercel Serverless Function |
| **Production Database** | Cloud (Neon) | Serverless PostgreSQL 16 | Connection pooling + SSL |
