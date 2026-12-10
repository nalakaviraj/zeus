# Zeus agent working rules

Read `docs/ZEUS_AGENT_DEVELOPMENT_PLAN.md` before editing code. Stage 1 is the current review candidate; see `review/STAGE_1_REVIEW.md`. Do not start Stage 2 until its review is accepted. The applied SQL files are `001_identity.sql` and `005_audit_key_snapshot.sql`; there is no data conversion from another database.

1. Work only on a stage that has been approved for implementation. Stage 0 is review of the plan. Stop after each stage and provide a short review note before continuing.
2. Keep `src/lib/zeus.ts` as a small public entry point. Put page, publication, layout, navigation, and media rules in separate domain files under `src/lib/zeus/`. Keep `src/lib/identity.ts` as the identity entry point. Admin actions and agent routes authenticate, validate input, and call the same services. Check authority inside each service. Routes and UI must not write content tables directly.
3. Keep drafts private. Only an approved exact version may become public. Use one database transaction for related version, route, pointer, and audit changes.
4. Use numbered, append-only SQL files. The migration runner records applied files. Never edit an applied file or silently discard data.
5. Keep optional modules outside the core and register widgets/modules from source at build time. Do not add a runtime plugin loader.
6. Never commit or print real passwords, raw keys, local environment files, private drafts, or contact messages. Check the installed Next.js documentation before writing routes or Server Actions.
7. Record changed files, SQL numbers and tables, verification commands/results, and remaining limits in each stage review note.
8. Build one complete feature slice at a time: validator, service, storage, human control, agent operation, and focused boundary checks. Do not create generic helpers or new dependencies without a concrete second use. Explain every new abstraction and dependency in the review note.
9. Enforce import direction in lint: routes and Server Actions may call services but not content repositories; UI may not import database code; core services may not import site UI or optional modules. Review and remove duplicate rules, unused code, and circular imports before a stage is submitted.
10. From the first code stage, implement the QA scripts in plan section 10.1. Run `qa:fast` for each proposed code change and `qa:stage` before stage review. Use a disposable PostgreSQL database for tests. Record failures and fixes; do not describe a skipped check as passing.
11. For a bug, reproduce the failure, identify the owning rule, and fix that rule at its source. Remove a superseded workaround instead of adding a second path. Keep a focused regression check and run the stage QA before review. An applied SQL file is immutable; a later SQL correction must explain why it was needed.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
