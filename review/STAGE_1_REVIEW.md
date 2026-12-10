# Zeus Stage 1 — local foundation and accounts

**Status:** Review candidate, updated 10 December 2026. Remote CI and human review remain open. Stage 2 (pages) has not started.

**Repository move:** GitHub is now the primary code host because this Phabricator installation has no Drydock test machine or blueprint. The Phabricator repository remains as a backup. [The first GitHub fast QA run](https://github.com/nalakaviraj/zeus/actions/runs/48525496457) passed on commit `4b483b5`. `.github/workflows/qa.yml` runs fast QA on pushes and the complete stage QA on a `stage-*` review tag or a manual run. A remote complete-stage result must still be observed before the CI gate is complete. The older Phabricator notes below record the earlier investigation.

The GitHub repository was publicly visible when checked on 10 December 2026, although a private repository was recommended. The owner must decide whether to change its visibility; no visibility setting was changed by the development agent.

## What this stage delivers

An owner can start a clean local installation, sign in, create and disable users, reset passwords, revoke sessions, and issue or revoke scoped agent keys. Editors can sign in and change a temporary password, but cannot manage accounts. The admin menu is on the left. Agent account operations use the same identity services as the admin controls.

The public home page is a setup page. Page editing and publishing begin in Stage 2 after this review.

## Files and boundaries

- `db/001_identity.sql` creates Better Auth's `user`, `account`, `session`, `verification`, `apikey`, and `rateLimit` tables, plus `zeus_user_access` and append-only `audit_events`. The runner in `scripts/db-migrate.mjs` creates `zeus_migrations` and applies each numbered SQL file once.
- `db/005_audit_key_snapshot.sql` removes the audit event's foreign key to `apikey`. Better Auth deletes expired keys; audit records must keep the key ID after deletion. File `001` was already applied locally, so this correction is a new file. No existing rows were discarded.
- `src/lib/identity.ts` exports account and key services. `src/lib/identity/` holds password, session, key, policy, database, and audit logic. Admin Server Actions and `/api/agent/v1` call those services. The public Better Auth route exposes sign in, sign out, and session lookup only; its library admin and key routes return 404.
- `src/app/admin/` provides login, password change, users, sessions, keys, and a left sidebar. Later CMS sections show a stage notice. `src/app/api/agent/v1/` exposes the matching account operations described in `docs/openapi-agent-v1.json`.
- `scripts/owner-bootstrap.mts` creates the first owner through a local one-time command. `scripts/db-backup.mjs` creates a private PostgreSQL dump. `scripts/db-restore.mjs` accepts only a new `zeus_restore_*` database. `scripts/qa-stage.mts` builds disposable accounts, proves a restore, starts the app, runs browser/API/accessibility checks, and removes its test data.
- `tests/unit/`, `tests/db/`, `tests/e2e/`, `tests/api/`, and `tests/a11y/` contain the focused checks. [The Phabricator CI setup note](STAGE_1_CI_SETUP.md) gives the exact remote build steps; the build plan has not been configured or observed yet.

## Decisions for review

The approved plan named Next.js 16.4.3. A security advisory blocked its build, so the lockfile pins Next.js and `eslint-config-next` to 16.5.1. `npm audit --audit-level=high` reports zero known vulnerabilities. Please accept this version change and the additive `005` audit-key correction at this gate.

`005` only changes the independent audit-key link. Existing Stage 1 installations apply it after `001`; a fresh installation that later includes `002`–`004` can apply it after those files. It does not depend on page, layout, menu, media, or settings tables.

ESLint is pinned to 9.39.5 because several plugins in the pinned Next.js lint config declare support through ESLint 9. The package manager marks that ESLint version as outside its support window; local lint checks pass. Review the lint toolchain version at the next dependency update. The `auth` development dependency generates the pinned Better Auth table definitions; Vitest, Playwright, and axe provide the planned QA checks. No CMS content dependency was added.

## Verification

- `npm ci`: passed from the final lockfile; 501 packages installed, zero reported vulnerabilities. It emitted an ESLint 9 support warning, but no peer-override warnings.
- `npm run db:migrate`: applied `001` and `005` locally; a second run skips both.
- `npm run owner:bootstrap` with a disposable database: passed; created one owner who must change the temporary password. The credential was captured only in the private test process and was not displayed in verification output.
- `npm run qa:stage`: passed typecheck, lint, format, 1 unit test, 1 isolated database test, production build, and dependency audit; the disposable stage run matched account and audit counts after backup/restore, then passed 2 browser, 5 API, and 2 automated accessibility tests. The browser check included a denied last-owner change with an ordinary-language message. The agent checks included unauthenticated and limited keys, revoked keys, closed library routes, and malformed input.
- During verification, the first clean-install rerun timed out in the database test under disk and memory pressure. Package-cache cleanup restored disk space; the test timeout was raised from 30 to 120 seconds. The bootstrap script initially used `.ts` for top-level `await`; moving it to `.mts` fixed its direct CLI run. Formatting and browser-selector mistakes in later runs were fixed. The final full `qa:stage` command passed.
- `review/images/stage1-admin.png` shows the left-sidebar admin home using disposable test data. It contains no credential or private content.

## Limits at this gate

- The repository is hosted in Phabricator. The prior `.github/workflows/qa.yml` was inert on this host and has been removed. `scripts/ci-check.sh` and [the CI setup note](STAGE_1_CI_SETUP.md) specify the exact fast and stage commands for a disposable worker. A Harbormaster build plan and worker need to be confirmed in the server interface, configured if absent, and observed running. Local application QA is verified; remote CI is not.
- Local media backup is not applicable yet; image storage begins in a later stage.
- The setup home page and later CMS sidebar screens do not provide content operations yet.
- Automated accessibility scans cover login, account management, and the setup page. Human keyboard review of the visual builder belongs to its later stage.
- Page publication does not exist yet, so the editor-cannot-publish part of the Stage 1 acceptance condition can only be checked when Stage 2 adds the page workflow. The editor is already denied owner account operations.

## Maintainability check — 10 December 2026

I checked whether the code follows its own boundaries before Stage 2. The admin form and key service each had a separate agent-scope list. Both now use the pure `src/lib/identity/scopes.ts` catalog; `tests/unit/scopes.test.ts` checks uniqueness and owner-only membership. A probe showed that lint previously allowed a route to import `src/lib/identity/db.ts` directly. `eslint.config.mjs` now rejects that import; the same probe exits with a `no-restricted-imports` error. `AGENTS.md` now requires bug fixes at the owning rule, removal of superseded workarounds, and a focused regression check. No database schema or dependency changed.

Verification after these changes: `npm run qa:stage` passed typecheck, lint, format, two unit tests, the isolated database test, production build, dependency audit, disposable backup/restore, two browser tests, five API tests, and two accessibility tests. A direct lint probe for a route importing `@/lib/identity/db` exited with a `no-restricted-imports` error. The first full rerun reached the browser stage but its 30-second app-readiness limit expired on this slow machine. `scripts/qa-stage.mts` now uses a bounded two-minute readiness check; the focused disposable run and the final complete run passed. The earlier local preview server was stopped to free memory during verification.

## CI host correction — 10 December 2026

The repository web host identifies itself as Phabricator. The GitHub Actions workflow was not a working CI integration for this repository and was removed. `review/STAGE_1_CI_SETUP.md` gives the server administrator an exact Harbormaster plan, trigger, disposable-worker requirements, and the repository-owned command `bash scripts/ci-check.sh fast` (or `stage` for the review build). `bash -n scripts/ci-check.sh` passed; the script rejected an existing `.env.local` and an invalid mode as intended. `npm run qa:fast` passed after this change, including two unit tests, the isolated database test, production build, and an audit with zero reported vulnerabilities. This checkout has no authenticated access to Harbormaster or its worker, so the remote build result remains unverified. Do not mark the remote CI gate as passed until its build results are recorded.
