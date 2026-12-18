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
| `MIGRATION_DATABASE_URL` | Neon direct connection for schema changes | Needed only in the trusted environment that runs production migrations; preferably keep it off the public runtime project. The CLI refuses to use `DATABASE_URL` as a production fallback. |
| `JWT_SECRET` | Signs session JWTs & salts HMAC-SHA256 OTPs | **Minimum 32 random characters** |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | Include the Production frontend origin `https://adei-website.vercel.app` and the exact Preview origin(s) that should reach this API. |
| `TRUST_PROXY` | Reverse-proxy hop count for `req.ip` | Set to `1` on Vercel so `req.ip` & rate limits track real client IPs |
| `FRONTEND_URL` | Canonical public portal URL | Used in emails, Open Graph links & unsubscribe links |
| `CRON_SECRET` | Bearer secret for scheduled cron endpoints | Authorizes event reminders, weekly digest, and expired guest club-application cleanup |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Outbound email credentials | Used for OTP verification, event reminders, moderation & digest |
| `ADEI_ADMIN_EMAIL` | Bureau notification inbox | Receives moderation alerts (new club/event submissions) |
| `STORAGE_PROVIDER` | Media storage backend | Set to `cloudinary` in production; local storage is for development |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary media credentials | Stores media. New event images/documents use authenticated private assets until approval; event uploads fail closed if Cloudinary is unavailable. Existing public URLs are not migrated by this change. |
| `SENTRY_DSN` *(optional)* | Error tracking DSN | Leave unset to disable; set for automatic backend error reporting |

### Trusted Production migration environment (GitHub Actions)

The production migration workflow is manual and must be run from `main`. In **GitHub → Settings → Environments**, configure an environment named `production`, require maintainer approval, and add `MIGRATION_DATABASE_URL` as an environment secret. Use the direct Neon URL (without `-pooler`) for branch `production`, database `adei_db`, and role `adei_migrator`. Keep this URL out of Vercel and repository-wide secrets.

### Frontend (Vercel Frontend Project)
| Variable | Purpose | Notes |
| :--- | :--- | :--- |
| `VITE_API_URL` | API base URL | Set the matching API origin at build time: Production frontend → Production API; Preview frontend → Preview API. The Vercel frontend currently calls the API directly; `frontend/vercel.json` does not define an `/api/*` proxy rewrite. |
| `VITE_SENTRY_DSN` *(optional)* | Frontend error tracking DSN | Optional Sentry browser reporting |

### Preview Environment Isolation

The API Preview environment must use its own Neon branch and its own `DATABASE_URL`; do not apply one Production database URL to both Production and Preview. Set a separate random `PREVIEW_JWT_SECRET` in Vercel Preview; `server/config/env.ts` uses it only when `VERCEL_ENV=preview`, while Production continues to use `JWT_SECRET`. Set `CORS_ORIGINS` to the exact frontend Preview origin. Keep Production values scoped to Production.

Preview and Production can use the same Cloudinary account only because the API prefixes new Preview media with `adei-preview/` and private Preview media with `adei-private-preview/`. Preview deletion is restricted to those folders, so copied Production media references cannot be deleted from a Preview deployment. Do not remove this guard without replacing it with separate Preview storage credentials.

The API Preview deployment is reachable by the Preview frontend only after its database and storage behavior are isolated. Keep API route authentication and role checks enabled regardless of Vercel Deployment Protection settings.

### Scheduled jobs and guest application retention

The GitHub Actions workflow [scheduled-emails.yml](../.github/workflows/scheduled-emails.yml) also sends event reminders hourly, sends the weekly digest on Mondays, and runs guest club application cleanup daily at 03:30 UTC. The cleanup removes guest applications after their recorded club mandate has ended. It requires `CRON_SECRET`; if the secret is missing, the cleanup job fails instead of silently skipping retention. Verify the GitHub Actions run history and `CRON_SECRET` before relying on this scheduled deletion. Do not place applicant personal data in workflow logs.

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
3. **Neon Database Password Rotation:**
   * Rotate the application role password inside the Neon Console and update the pooled `DATABASE_URL` in Vercel Backend Env, then redeploy.
   * If a separate migration role is configured, rotate it separately and update `MIGRATION_DATABASE_URL` only in the trusted environment that runs migrations.
4. **Cloudinary API Keys (`CLOUDINARY_API_SECRET`):**
   * Generate a new API Key/Secret pair in Cloudinary -> Settings -> Access Keys, update Vercel Env, redeploy, and only then revoke the old key in Cloudinary.
5. **SMTP Password (`SMTP_PASS`):**
   * Generate a new App Password on the institutional Gmail/SMTP provider, update `SMTP_PASS` in Vercel Env, and redeploy.

---

## 3. How to Run Database Migrations on Neon

> **CRITICAL RULE:** Always use Neon's **direct (non-pooled)** connection string for migrations (the hostname WITHOUT `-pooler`). PgBouncer pooled endpoints can fail on DDL statements and transaction locks.

Production migrations must use `MIGRATION_DATABASE_URL`, which should contain the direct URL and migration role. The CLI now stops if this variable is missing rather than using the runtime account. Keep the real URL in a secure environment variable or secret manager; do not put it in Git or shared command history.

Run the GitHub Actions workflow **Production database migrations** manually from branch `main`. The `production` GitHub Environment should require maintainer approval and hold `MIGRATION_DATABASE_URL` as an environment secret. The workflow installs server dependencies and runs `npm run migrate`; it does not run automatically on pushes or deployments. Do not add the migration URL to the Vercel API project.

### Apply Pending Migrations
```bash
NODE_ENV=production MIGRATION_DATABASE_URL="postgresql://MIGRATOR:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" npm --prefix server run migrate
```

### Verify Applied Migrations
```bash
NODE_ENV=production MIGRATION_DATABASE_URL="postgresql://MIGRATOR:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" npx --prefix server sequelize-cli db:migrate:status
```

### Roll Back the Most Recent Migration (Emergency Only)
```bash
NODE_ENV=production MIGRATION_DATABASE_URL="postgresql://MIGRATOR:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" npm --prefix server run migrate:undo
```

---

## 4. How to Back Up and Restore the Database

### Manual Neon Backup (`pg_dump`)
Use the **direct** Neon URL:
```bash
pg_dump "postgresql://USER:PASS@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require" -F c -f backups/neon_manual_$(date +%F).dump
```
*(The local `npm --prefix server run db:backup` script creates plain `.sql` backups for its configured local database and purges files older than 30 days. It does not encrypt them. Store backups securely and encrypt them before sharing or retaining them outside the development machine.)*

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
3. Run the pending migrations afterward with the dedicated migration connection to confirm `SequelizeMeta` matches the active codebase.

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
  * Point UptimeRobot / Better Stack to `GET https://adei-api-phi.vercel.app/health` (confirm this remains the active Production API origin in Vercel).
  * Returns HTTP `200` when both Express and Neon PostgreSQL (`SELECT 1`) are healthy, and HTTP `503` if the database is unreachable.
* **Scheduled Email Jobs ([.github/workflows/scheduled-emails.yml](../.github/workflows/scheduled-emails.yml)):**
  * Add `CRON_SECRET` to **both** Vercel Backend Environment Variables and GitHub Repo Secrets (`Settings -> Secrets and variables -> Actions`).
  * GitHub Actions triggers `POST /api/cron/event-reminders` hourly (24h before approved events, idempotent via `reminderSentAt`) and `POST /api/cron/weekly-digest` Mondays at 08:00 UTC.
