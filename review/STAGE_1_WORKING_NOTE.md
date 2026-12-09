# Stage 1 working note — local foundation

**Superseded by [the Stage 1 review note](STAGE_1_REVIEW.md).** The text below records the earlier shell-only checkpoint.

**Status:** In progress, 8 December 2026. This is not the account-stage review submission.

## What is in place

- The pinned Node.js 22 application shell uses TypeScript, React, and Next.js. The home route is a setup page until CMS pages are built.
- PostgreSQL 17 runs locally through Compose, with its data in a dedicated Docker volume.
- `setup:local` creates local credentials outside the repository and links `.env.local` to that private file. It does not replace an existing link.
- Type checking, ESLint import boundaries, Prettier, the production build, and dependency auditing are available.

## Version amendment for review

The approved plan specified Next.js 16.4.3. Its build stopped on a security advisory. The application now pins Next.js and `eslint-config-next` to 16.5.1; `npm audit` reports no known vulnerabilities. This change should be accepted as a plan amendment at the stage 1 review. No other planned stack component changed.

## Changed files and schema

Application/configuration: `package.json`, `package-lock.json`, `.npmrc`, `.gitignore`, `.prettierignore`, `.prettierrc.json`, `tsconfig.json`, `eslint.config.mjs`, `compose.yaml`, `.env.example`, `src/app/*`, and `scripts/setup-local.mjs`.

No numbered SQL file or CMS table exists yet. `001_identity.sql` is the next schema file.

## Checks completed

- `npm run setup:local`: created local credentials; the linked file resolves to permissions `0600`.
- `docker compose up -d db` and `docker compose exec -T db pg_isready -U zeus -d zeus`: PostgreSQL healthy and accepting connections.
- `npm run typecheck`, `npm run lint`, `npm run format:check`, and `npm run build`: passed.
- `npm ci`: passed before the ESLint 10 update. Repeat it against the final stage 1 lockfile before review.
- `npm audit --audit-level=high`: passed; the package audit reports zero vulnerabilities after the Next.js update.
- `PORT=3100 npm run start` and `curl http://127.0.0.1:3100/`: setup page returned successfully.

## Remaining in this stage

Create and review `001_identity.sql` against the pinned Better Auth schema. Add the SQL runner, owner bootstrap, accounts, sessions, scoped agent keys, audit events, backup and restore, and the planned database/browser QA scripts. Demonstrate owner and editor permissions before submitting stage 1 for review.
