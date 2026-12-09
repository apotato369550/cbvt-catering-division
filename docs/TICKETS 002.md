# Deployment tickets

Six tickets to move the app from SQLite on laptops to a hosted PostgreSQL database and a live deployment on Vercel. Each ticket below is a separate GitHub issue; paste each block as its own issue.

**Order:** DB-3 (with CI-2) -> DEP-1 -> DEP-2 -> QA-1 -> DOC-2

---

# DB-3 · Switch from SQLite to PostgreSQL

**Priority:** High · **Size:** L · **Depends on:** all feature tickets merged (or merges paused) · **Blocks:** CI-2, DEP-1, DEP-2

## Description
Move Prisma from SQLite to PostgreSQL so the app can use a hosted database. SQLite files are not reachable from Vercel. The existing migrations contain SQLite-specific SQL and will not run on PostgreSQL, so this ticket replaces them with one new baseline migration. This is the one planned exception to the rule "never edit existing migrations", and it needs a team freeze.

## Acceptance Criteria
- Before starting: every open pull request is merged or parked, and the team agrees not to merge anything else until this ticket is merged.
- `prisma/schema.prisma` uses `provider = "postgresql"`. The models are unchanged.
- `prisma7.config.ts` reads the PostgreSQL address from `DATABASE_URL`.
- `lib/db.ts` uses the PostgreSQL driver adapter (`@prisma/adapter-pg` with `pg`). The SQLite packages (`better-sqlite3`, `@prisma/adapter-better-sqlite3`) are removed from `package.json`.
- The old `prisma/migrations` folder is replaced by a single new baseline migration created against an empty PostgreSQL database.
- Local development has a documented, working way to run PostgreSQL (for example a `docker-compose.yml`), and `.env.example` shows the address format with no real credentials.
- The demo seed runs on PostgreSQL and is still safe to run twice.
- `npm run db:check`, `npm run auth:check`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` pass against PostgreSQL.
- The README's database decision (ADR-002) is updated: the database is now PostgreSQL, and the old SQLite trade-off note is removed.
- The pull request description contains the exact reset steps every teammate must run after merging.

## Implementation notes
- Branch from fresh `develop`: `DB-3-postgres`.
- Start a local PostgreSQL, then:
  ```bash
  npm uninstall better-sqlite3 @prisma/adapter-better-sqlite3
  npm install pg @prisma/adapter-pg
  npm install -D @types/pg
  ```
- In `lib/db.ts`, create the client with the adapter:
  ```ts
  import "dotenv/config";
  import { PrismaPg } from "@prisma/adapter-pg";
  import { PrismaClient } from "../generated/prisma/client";

  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
  ```
  Keep the existing single-instance pattern for development. The Vercel guide in Prisma's docs shows a connection-pool variant for serverless; apply it in DEP-2.
- Create the new baseline: delete `prisma/migrations`, then run `npx prisma migrate dev --name init` against the empty database.
- Old SQLite data is not carried over. The seed recreates the demo data.
- Delete any local `dev.db` files. `*.db` can stay in `.gitignore`.

## Reset steps for the team (put in the PR description)
```bash
git checkout develop
git pull origin develop
npm install
# start your local PostgreSQL (for example: docker compose up -d)
cp .env.example .env     # then set DATABASE_URL and SESSION_SECRET
npx prisma migrate dev
npx prisma db seed
npm run db:check
```

## How to test
- [ ] A fresh clone can follow the README and reach a working app on PostgreSQL
- [ ] Sign in with a demo account, add a material, log consumption, create a purchase order
- [ ] Running the seed twice does not duplicate data
- [ ] `git ls-files prisma/migrations` shows only the new baseline
- [ ] No SQLite package remains in `package.json`

## Out of scope
- Moving data from existing SQLite databases
- Hosting and Vercel settings (DEP-2)

---

# CI-2 · Run CI against PostgreSQL

**Priority:** High · **Size:** M · **Depends on:** DB-3 (do it in the same pull request as DB-3, or merge immediately after, because CI fails on the new database until this is done)

## Description
The pipeline currently creates a SQLite file. After DB-3 it must run the same checks against a PostgreSQL database that exists only for the duration of the run.

## Acceptance Criteria
- `.github/workflows/ci.yml` starts a PostgreSQL service container with a health check.
- `DATABASE_URL` in the workflow points at that container.
- The workflow applies migrations (`npx prisma migrate deploy`), seeds, then runs `db:check`, the formatting check, lint, and build.
- `npm run auth:check` also runs in CI, with a throwaway `SESSION_SECRET` of 32 or more characters set only in the workflow.
- The job is still named `check`, so branch protection keeps working.
- A pull request that breaks any step shows a red check.

## Implementation notes
Add to the `check` job, replacing the old `env`:
```yaml
    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_USER: postgres
          POSTGRES_PASSWORD: postgres
          POSTGRES_DB: cbvt_test
        ports:
          - 5432:5432
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s
          --health-timeout 5s
          --health-retries 10
    env:
      DATABASE_URL: postgresql://postgres:postgres@localhost:5432/cbvt_test
      SESSION_SECRET: ci-only-secret-not-used-anywhere-else-0123456789
```
These credentials are for the temporary test container only and are not real secrets.

## How to test
- [ ] The pull request shows a green `check`
- [ ] Temporarily break a lint rule or a type: CI goes red. Revert it.
- [ ] The CI log shows migrations applied and the seed completed

## Out of scope
- Deployment or secrets for production (DEP-2)

---

# DEP-1 · Production seed

**Priority:** High · **Size:** S · **Depends on:** DB-3

## Description
The demo seed creates three users with the well-known password `demo1234`. That must never reach production. Add a separate production seed that creates exactly one real admin and the default workspace settings, and stop the demo seed from running in production.

## Acceptance Criteria
- A new script `prisma/seed-production.ts` and an npm script `db:seed:prod`.
- It reads `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from the environment and refuses to run if any is missing.
- It refuses a password shorter than 12 characters or equal to `demo1234`.
- It creates one `ADMIN` user (email saved in lowercase, password hashed with bcrypt) and the default `WorkspaceSetting` row. It creates no sample materials, orders, batches, or other users.
- It does nothing if a user already exists (safe to run twice).
- It never prints or logs the password.
- The demo seed exits with a message if `NODE_ENV` is `production`.
- The README documents how to run it once against the production database, from a developer's computer, with the values passed in the terminal and never committed.

## Implementation notes
- Reuse the bcrypt settings from the demo seed.
- Usage example for the README:
  ```bash
  DATABASE_URL="<production address>" ADMIN_NAME="..." ADMIN_EMAIL="..." ADMIN_PASSWORD="..." npm run db:seed:prod
  ```
- There is no "change password" screen yet, so choose a strong password at seed time. Raise a follow-up ticket if the team wants one.

## How to test
- [ ] On a clean local PostgreSQL, run the production seed: one admin, no demo data
- [ ] Sign in with that admin
- [ ] Run it again: nothing changes
- [ ] Run it with a weak password or a missing variable: it refuses
- [ ] Run the demo seed with `NODE_ENV=production`: it refuses

## Out of scope
- Change or reset password flows

---

# DEP-2 · Hosted database and Vercel project

**Priority:** High · **Size:** M · **Depends on:** DB-3, CI-2, DEP-1

## Description
Create the hosted PostgreSQL database and the Vercel project, configure environment variables and the build, and complete the first successful production deployment. Most of this ticket is done in the provider dashboards. The only code change is a small build script.

## Acceptance Criteria
- A hosted PostgreSQL database exists with a pooled connection address for the running app (and a direct address for migrations if the provider requires one).
- A Vercel project is connected to the GitHub repository, with `main` as the production branch.
- Production environment variables are set in Vercel: `DATABASE_URL` and a new, strong `SESSION_SECRET` that no developer uses locally. Admin seed variables are **not** stored in Vercel.
- Preview deployments either use a separate database or are turned off, so a test branch cannot touch production data.
- `package.json` has `"vercel-build": "prisma generate && prisma migrate deploy && next build"`, and `prisma` is in `dependencies` (not only dev dependencies) so the build can find it.
- The production database is seeded once with DEP-1.
- The first deployment succeeds and the admin can sign in over HTTPS.
- No secrets are in the repository, and the production URL is recorded in the README.

## Implementation notes
- Choose the database provider (for example Supabase or Neon) and compare current free-tier limits before committing.
- Some providers want a direct (non-pooled) address for `prisma migrate deploy` and a pooled one for the app. Check the provider's Prisma guide and, if needed, apply the Vercel connection-pool example from Prisma's docs in `lib/db.ts`.
- Release process: merges to `develop` do not go live. A release is a pull request from `develop` into `main` opened by the project manager.
- Dashboard changes do not need a pull request. Record what was configured in the issue.

## How to test
- [ ] The deployment finishes without build errors
- [ ] The production site loads over HTTPS and redirects to sign-in
- [ ] The admin signs in; no demo account exists
- [ ] Refresh while signed in: the session persists
- [ ] The Vercel logs show no errors
- [ ] A pull request creates a preview that does not use the production database

## Out of scope
- Custom domain, monitoring, and automated backups (list as follow-ups)

---

# QA-1 · Regression pass on the deployed app

**Priority:** High · **Size:** M · **Depends on:** DEP-2

## Description
Test every feature on the live site, not only on laptops, and record what is found. Anything that fails becomes a bug ticket. Do not announce the app as ready while a high-priority bug is open.

## Acceptance Criteria
- Every item below is checked on the production URL and the result is recorded in the issue (pass, fail with a link to the bug).
- A phone-sized screen and a laptop-sized screen are both tested.
- The Vercel logs are checked for errors during the run.

**Login:** sign in works; wrong password and unknown email show the same message; a deactivated member cannot sign in; Remember me; sign out; protected pages redirect to sign-in.
**Team:** list; add; edit; duplicate email rejected; deactivate and reactivate; cannot deactivate yourself or the last admin; settings save.
**Inventory:** list with balances; add; edit; archive; search; log consumption updates the balance; low-stock flag.
**Production:** list shows today's batches (check the date around Manila midnight); log; queue and change status; void.
**Purchase orders:** create with several lines; status filter; update status; approval when the setting is on; delivery adds stock once; cancel.
**Overview:** the numbers match the other pages; period filter; low-stock notice; quick activity dialog.
**General:** loading, empty, and error states; keyboard-only walkthrough of one page; an automated accessibility check; no sample data visible.

## Implementation notes
- Use a separate test admin and remove any test data afterwards, or run the pass before real use begins.
- Fixes go through the normal ticket and pull request process.

## Out of scope
- Load testing and security penetration testing

---

# DOC-2 · Deployment and operations documentation

**Priority:** Medium · **Size:** S · **Depends on:** DB-3, DEP-2

## Description
Write down how the app is hosted and operated so the team and future maintainers can run, deploy, and recover it.

## Acceptance Criteria
- The README describes the hosting setup: the app on Vercel and the database on the chosen PostgreSQL provider.
- A table lists every environment variable by **name only** (never values) with what it is for and where it is set.
- Local setup with PostgreSQL is documented, including how to reset a local database.
- The release process is documented: pull request from `develop` into `main`, and what happens after merging.
- How to run the production seed is documented, plus how to roll back (redeploy a previous deployment in Vercel).
- Backup and restore notes are included for the database.
- A known limitations section lists: everyone signed in has full access except purchase order approval, there is no password reset or change screen, and any other open decisions.
- A new architecture decision records the hosting choice and the reasons.

## How to test
- [ ] A teammate follows the README from a clean machine and gets a working local setup
- [ ] No secrets or real addresses appear in the file