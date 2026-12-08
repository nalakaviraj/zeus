# Zeus agent working rules

Read `docs/ZEUS_AGENT_DEVELOPMENT_PLAN.md` before editing code. This repository starts with no application code, SQL files, or content data. The plan's clean-build SQL sequence begins at `001_identity.sql`; there is no data conversion from another database.

1. Work only on a stage that has been approved for implementation. Stage 0 is review of the plan. Stop after each stage and provide a short review note before continuing.
2. Keep page and publication rules in `src/lib/zeus.ts` and identity rules in `src/lib/identity.ts`. Admin actions and agent routes authenticate, validate input, and call the same services. Check authority inside each service.
3. Keep drafts private. Only an approved exact version may become public. Use one database transaction for related version, route, pointer, and audit changes.
4. Use numbered, append-only SQL files. The migration runner records applied files. Never edit an applied file or silently discard data.
5. Keep optional modules outside the core and register widgets/modules from source at build time. Do not add a runtime plugin loader.
6. Never commit or print real passwords, raw keys, local environment files, private drafts, or contact messages. Check the installed Next.js documentation before writing routes or Server Actions.
7. Record changed files, SQL numbers and tables, verification commands/results, and remaining limits in each stage review note.
