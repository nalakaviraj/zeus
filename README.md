# Zeus CMS

Zeus is a reusable CMS for one website per installation. Human editors work in an admin interface; authenticated agents use matching operations. Both paths follow the same content, permission, review, and publication rules.

The first local release covers pages, exact-version owner approval, a visual page builder, reusable layouts, menus, images, and optional modules. Future widgets, plugins, and ecommerce use extension points without becoming part of the initial core.

## Current stage

Stage 1 is underway. The Next.js application shell and local PostgreSQL container run; the CMS schema and account workflows are still to be built. Follow the [agent development plan](docs/ZEUS_AGENT_DEVELOPMENT_PLAN.md). Its [PDF](docs/ZEUS_AGENT_DEVELOPMENT_PLAN.pdf) and [editable Word copy](docs/ZEUS_AGENT_DEVELOPMENT_PLAN.docx) contain the approved clean-build plan. See the [stage 1 working note](review/STAGE_1_WORKING_NOTE.md) for current evidence and limits.

To start the local foundation, run `npm ci`, `npm run setup:local`, `docker compose up -d db`, then `npm run dev`. The setup command creates an ignored `.env.local` link to a private file in your home directory. The website currently shows a setup page; admin login is not available yet. Each stage stops for human review before the next begins.

The plan specifies security, accessibility, API, and automated QA checks in sections 2.2 and 10.1. Type checking, linting, formatting, build, and dependency audit work now. Database and browser tests will be added with the account workflow.
