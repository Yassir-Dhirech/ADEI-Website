# ADEI ENSA Fès — Operations & Handover Runbook

> **Audience:** Incoming ADEI Bureau Executive Teams & Technical Maintainers  
> **Architecture:** Vercel Frontend SPA (`frontend/`) · Vercel Serverless Express API (`server/api/index.ts`) · Neon Serverless PostgreSQL (`DATABASE_URL`) · Cloudinary Storage

---

## 1. Required Production Environment Variables

### Backend (Vercel API Project)
| Variable | Purpose | Notes |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime mode | Set to `production` |
| `DATABASE_URL` | Neon pooled Postgres connection string | Used at runtime by Vercel Serverless functions |
| `JWT_SECRET` | Signs session JWTs & salts HMAC-SHA256 OTPs | **Minimum 32 random characters** |
| `CORS_ORIGINS` | Comma-separated allowed origins | e.g. `https://adei-ensa.vercel.app,https://adei-ensaf.ma` |
| `TRUST_PROXY` | Reverse-proxy hop count for `req.ip` | Set to `1` on Vercel so `req.ip` & rate limits track real client IPs |
| `FRONTEND_URL` | Canonical public portal URL | Used in emails, Open Graph links & unsubscribe links |
| `CRON_SECRET` | Bearer secret for scheduled cron endpoints | Authorizes `/api/cron/event-reminders` and `/api/cron/weekly-digest` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Outbound email credentials | Used for OTP verification, event reminders, moderation & digest |
| `ADEI_ADMIN_EMAIL` | Bureau notification inbox | Receives moderation alerts (new club/event submissions) |
| `STORAGE_PROVIDER` | Media storage backend | Set to `cloudinary` in production (`local` only works in dev) |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary media credentials | Stores event posters, club logos & photo albums |
| `SENTRY_DSN` *(optional)* | Error tracking DSN | Leave unset to disable; set for automatic backend error reporting |

### Frontend (Vercel Frontend Project)
| Variable | Purpose | Notes |
| :--- | :--- | :--- |
| `VITE_API_URL` | API base URL override | **Leave UNSET/EMPTY on Vercel** so requests stay same-origin via `/api/*` rewrites in `frontend/vercel.json` (required for Safari/iPhone cookies) |
| `VITE_SENTRY_DSN` *(optional)* | Frontend error tracking DSN | Optional Sentry browser reporting |

---

## 2. How to Rotate Secrets Safely

Use a cryptographically random 48+ byte string when generating secrets:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

1. **`JWT_SECRET` Rotation:**
   * Update `JWT_SECRET` in the Vercel API project environment variables and redeploy.
   * **Impact:** All logged-in users will need to log in again, and any pending 5-minute OTP codes or email unsubscribe tokens signed with the old secret become invalid.
2. **`CRON_SECRET` Rotation:**
   * Generate a new random secret, update `CRON_SECRET` in Vercel Backend Env, and update the corresponding `CRON_SECRET` secret in your external scheduler / GitHub Actions Secrets (`Settings -> Secrets and variables -> Actions`).
3. **Neon Database Password (`DATABASE_URL`) Rotation:**
   * Rotate the role password inside the Neon Console.
   * Update the **pooled** `DATABASE_URL` in Vercel Backend Env and trigger a redeploy immediately.
4. **Cloudinary API Keys (`CLOUDINARY_API_SECRET`):**
   * Generate a new API Key/Secret pair in Cloudinary -> Settings -> Access Keys, update Vercel Env, redeploy, and only then revoke the old key in Cloudinary.
5. **SMTP Password (`SMTP_PASS`):**
   * Generate a new App Password on the institutional Gmail/SMTP provider, update `SMTP_PASS` in Vercel Env, and redeploy.

---

## 3. How to Run Database Migrations on Neon

> **CRITICAL RULE:** Always use Neon's **direct (non-pooled)** connection string for migrations (the hostname WITHOUT `-pooler`). PgBouncer pooled endpoints can fail on DDL statements and transaction locks.

### Apply Pending Migrations
```bash
DATABASE_URL="postgresql://USER:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" npm --prefix server run migrate
```

### Verify Applied Migrations
```bash
DATABASE_URL="postgresql://USER:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" npx --prefix server sequelize-cli db:migrate:status
```

### Roll Back the Most Recent Migration (Emergency Only)
```bash
DATABASE_URL="postgresql://USER:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" npm --prefix server run migrate:undo
```

---

## 4. How to Back Up and Restore the Database

### Manual Neon Backup (`pg_dump`)
Use the **direct** Neon URL:
```bash
pg_dump "postgresql://USER:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" -F c -f backups/neon_manual_$(date +%F).dump
```
*(In local Docker setups, `npm --prefix server run db:backup` generates plain `.sql` backups into `backups/` and purges files older than 30 days.)*

### Restore a Backup
> **Warning:** Restoring overwrites existing database objects. On Neon, first create an instant point-in-time **Branch** in the Neon Console as a rollback snapshot before restoring into `main`.

1. **Custom `.dump` archive (recommended for Neon):**
   ```bash
   pg_restore --clean --if-exists --no-owner --no-acl -d "postgresql://USER:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" backups/neon_manual_YYYY-MM-DD.dump
   ```
2. **Plain `.sql` dump:**
   ```bash
   psql "postgresql://USER:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" -f backups/backup_file.sql
   ```
3. Run `npm --prefix server run migrate` afterward to confirm `SequelizeMeta` matches the active codebase.

---

## 5. How to Create or Reset an Administrator Account

Admin accounts are never created automatically at runtime. Use the CLI script in `server/scripts/createAdmin.js` (`12+` character password required):

### Create Initial Admin (Idempotent — Will Not Overwrite Existing)
```bash
ADMIN_USERNAME="admin_adei" ADMIN_EMAIL="bureau@adei-ensaf.ma" ADMIN_PASSWORD="StrongPassword123!" DATABASE_URL="postgresql://..." npm --prefix server run create-admin
```

### Force-Reset an Existing Admin's Password (Bureau Handover)
Pass `-- --reset` when transferring control to the new bureau president/IT manager:
```bash
ADMIN_USERNAME="admin_adei" ADMIN_EMAIL="bureau@adei-ensaf.ma" ADMIN_PASSWORD="NewBureauPassword123!" DATABASE_URL="postgresql://..." npm --prefix server run create-admin -- --reset
```
*(In Docker: `docker compose exec api npm run create-admin -- --reset`)*

---

## 6. Automated Tests & Health Checks

* **Local / CI Test Suite:**
  ```bash
  npm --prefix server test
  npm --prefix server run typecheck
  npm --prefix frontend run build
  ```
  `server/scripts/runTests.js`, `server/config/env.ts`, and `server/tests/setup.js` strictly lock `NODE_ENV=test` to the `adei_test` database and ignore `DATABASE_URL`, preventing tests from touching production data.
* **Uptime Monitoring Target:**
  * Point UptimeRobot / Better Stack to `GET https://adei-api-phi.vercel.app/health`.
  * Returns HTTP `200` when both Express and Neon PostgreSQL (`SELECT 1`) are healthy, and HTTP `503` if the database is unreachable.
* **Scheduled Email Jobs ([.github/workflows/scheduled-emails.yml](file:///c:/Users/asus/Desktop/projects/ADEI-Website/.github/workflows/scheduled-emails.yml)):**
  * Add `CRON_SECRET` to **both** Vercel Backend Environment Variables and GitHub Repo Secrets (`Settings -> Secrets and variables -> Actions`).
  * GitHub Actions triggers `POST /api/cron/event-reminders` hourly (24h before approved events, idempotent via `reminderSentAt`) and `POST /api/cron/weekly-digest` Mondays at 08:00 UTC.
