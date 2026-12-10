# Zeus CMS

Zeus is a reusable CMS for one website per installation. Human editors work in an admin interface; authenticated agents use matching operations. Both paths follow the same content, permission, review, and publication rules.

The first local release covers pages, exact-version owner approval, a visual page builder, reusable layouts, menus, images, and optional modules. Future widgets, plugins, and ecommerce use extension points without becoming part of the initial core.

## Current stage

Stage 1 (local foundation and accounts) is implemented and ready for human review. Its fast and full stage tests passed on GitHub. Stage 2 has not started. Follow the [agent development plan](docs/ZEUS_AGENT_DEVELOPMENT_PLAN.md). Its [PDF](docs/ZEUS_AGENT_DEVELOPMENT_PLAN.pdf) and [editable Word copy](docs/ZEUS_AGENT_DEVELOPMENT_PLAN.docx) contain the approved clean-build plan. See the [stage 1 review note](review/STAGE_1_REVIEW.md) for evidence and limits.

To start locally, run `npm ci`, `npm run setup:local`, `docker compose up -d db`, `npm run db:migrate`, and `npm run owner:bootstrap`. The bootstrap command displays the first owner's temporary credential once; sign in at `/admin/login`. Run `npm run dev` to start the app. The setup command creates an ignored `.env.local` link to a private file in your home directory. Each stage stops for human review before the next begins.

The plan specifies security, accessibility, API, and automated QA checks in sections 2.2 and 10.1. Run `npm run qa:fast` for code changes and `npm run qa:stage` before a stage review. The stage suite starts the built app with a disposable database and checks browser login, scoped agent keys, accessibility, and database restore. Local backups use `npm run db:backup`; `npm run db:restore -- <backup.dump> --database=zeus_restore_name` restores only into a new disposable database.
