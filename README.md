# Zeus CMS

Zeus is a reusable CMS for one website per installation. Human editors work in an admin interface; authenticated agents use matching operations. Both paths follow the same content, permission, review, and publication rules.

The first local release covers pages, exact-version owner approval, a visual page builder, reusable layouts, menus, images, and optional modules. Future widgets, plugins, and ecommerce use extension points without becoming part of the initial core.

## Current stage

This is a clean repository. The application and database have not been created. Review the [agent development plan](docs/ZEUS_AGENT_DEVELOPMENT_PLAN.md) before starting the first code stage. Its [PDF](docs/ZEUS_AGENT_DEVELOPMENT_PLAN.pdf) and [editable Word copy](docs/ZEUS_AGENT_DEVELOPMENT_PLAN.docx) contain the same clean-build plan.

The first code stage creates the local application, PostgreSQL schema, managed accounts, agent keys, and audit records. Each stage stops for human review before the next begins.

The plan also specifies security, accessibility, API, and automated QA checks in sections 2.2 and 10.1. Those checks are planned, not yet implemented in this clean repository.
