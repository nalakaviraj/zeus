# Zeus CMS — Agent Development Plan

**Clean-build review copy · 8 December 2026**

## 1. What to build

1. Build Zeus as a reusable starting point for content websites. Each installation serves one website. A developer or agent starts with a site brief, chooses its design and optional features, and builds the site without changing the CMS core.
2. Give humans an admin interface and agents an authenticated API. Every content or account task available in admin must have an agent equivalent. Both must use the same validation, permissions, and Zeus services.
3. The first local release includes accounts, pages, exact-version owner approval, a visual page builder, reusable layouts, menus, images, and optional news and contact modules.
4. Prove reuse with three clean installations: a service business, a news publication, and a portfolio or organisation. At least one editor must design and reuse a layout without writing code.
5. Allow a developer to add a new page widget through a registry. Keep a path for future plugins and ecommerce without adding commerce tables or a runtime plugin loader now.
6. Leave listings, banners, transactions, custom application workflows, multiple languages, scheduled publishing, a plugin marketplace, and production deployment for later briefs.
7. The local release is complete when another developer can install Zeus from a clean checkout, build all three sites, complete editor, owner, and agent tasks, and restore database and image backups from the instructions. A public visitor must never receive draft or unapproved content.
8. Finish and demonstrate one stage at a time. Stop after each stage for human review. This document gives build instructions; it does not approve a stage by itself.

## 2. How Zeus is organised

1. Use Node.js 22.23.1, TypeScript, React 19, Next.js 16.4.3, PostgreSQL 17, Zod 4, `pg`, Better Auth 1.7.14, and `@better-auth/api-key` 1.7.14. Fix the installed versions in `package-lock.json`. Add Sharp 0.35.5 when image uploads are built. Zeus owns the CMS engine; Payload is used only for comparison.
2. Run the public website, admin, and agent API inside one Next.js application. Agent routes begin `/api/agent/v1`.
3. Keep `src/lib/zeus.ts` as a small public entry point that exports Zeus operations. Put page, publication, layout, navigation, and media rules in separate domain files under `src/lib/zeus/`. Keep `src/lib/identity.ts` as the identity entry point; split its implementation by responsibility if it grows. These files are deployed with Zeus; page content is stored in PostgreSQL.
4. Let an admin action or API route identify the caller, check the request shape, and call a Zeus service. The service checks permission and changes content. Do not create a second set of publishing rules inside the UI or API route.
5. Save related changes together in a PostgreSQL transaction. For example, publishing a page creates a publication, moves the live pointer, changes its public route, and records an audit event. Either all of those changes succeed or none do.
6. Make the public website read the current **publication**, never the current draft. Keep images in private storage until a current publication references them.
7. Put colours, fonts, spacing, section rendering, and registered widgets in `src/site/`. Put optional news and contact code in separate module folders. Select modules from source when building the site. Do not run uploaded plugin code from admin.
8. Give admin a left sidebar with Pages, Review, Layouts, Navigation, Media, Users and keys, Settings, and screens for installed modules only.
9. Reserve `/admin`, `/api`, `/media`, `/login`, `/change-password`, `/news`, `/contact`, and `/sitemap.xml`. Editors cannot use those addresses for ordinary pages. Public pages use `/` or validated page paths.
10. Keep theme choices and enabled modules in source control. Keep page content and site settings in the database. A site design must not override owner approval rules.

### 2.1 Keep the code maintainable

1. Build a feature from end to end in one small reviewable slice: server validator, domain service, data access, admin control, agent operation, and checks for its permission and publication boundaries. Avoid a large code dump that combines unrelated features.
2. Keep dependencies flowing one way: admin/API entry points call domain services; services use data access; data access uses PostgreSQL. The public renderer reads published records. A domain service must not import an admin component, and core code must not import an optional module or site-specific UI.
3. Put shared rules in the service used by both human and agent paths. Do not copy the same permission, version, or validation rule into two handlers. Keep handlers short enough that their purpose is clear: identify the caller, parse input, call a service, format the result.
4. Split a file when it starts handling unrelated responsibilities. Name files for the domain work they perform. Do not create a generic framework, helper, or abstraction for a single use; extract one after two real uses show the common rule.
5. Add a dependency only for a specific required feature. Record why it is needed, what it replaces, and its effect on the installed site. Remove unused code and dependencies before review.
6. Configure lint to reject direct imports of content repositories from Route Handlers and Server Actions, database imports from UI components, and site or optional-module imports into core services. Keep the rule scoped so migration scripts can still access the database.
7. At every stage, show the changed dependency direction and identify any duplicated logic, growing multipurpose file, or circular import. Resolve those issues before asking for stage approval. Focused checks must exercise behavior and boundaries rather than repeat implementation details.

### 2.2 Standards and automated quality checks

1. Use **TypeScript strict mode**, ESLint, and Prettier for formatting. CI and local checks use the same package scripts and locked dependencies. A code change must pass type checking, lint, formatting, focused tests, and a production build before stage review.
2. Use [OWASP ASVS 5.0.0](https://asvs.owasp.org/) as the security checklist for the login, admin, agent API, content, and upload work. For each stage, record which requirements apply and the test or review that checks them. Do not claim ASVS certification from an automated scan.
3. Aim for [WCAG 2.2 Level AA](https://www.w3.org/TR/WCAG22/) in the admin and the public site. Check representative pages with `@axe-core/playwright`, then manually check keyboard navigation, focus order, labels, errors, and the builder's drag/reorder alternatives. An automated accessibility pass alone is insufficient.
4. Describe `/api/agent/v1` with [OpenAPI 3.1.2](https://spec.openapis.org/oas/v3.1.2.html). Document each operation's authentication, request, success response, and errors. Validate the description and test representative real responses against it when those routes are built. The running service's Zod validation remains the authority for requests.
5. Use **Vitest** for pure policy, validators, and small UI behavior; tests against a disposable **real PostgreSQL database** for transactions and constraints; and **Playwright** for the human and agent workflows through the running application. Test visible behavior and keep each browser test independent. Do not mock the database in a test intended to prove publishing or permissions.
6. Add a security check for known dependency vulnerabilities with [`npm audit --audit-level=high`](https://docs.npmjs.com/cli/commands/npm-audit/). Investigate each finding and document any temporary exception with its reason and expiry; do not run an automatic dependency fix without reviewing the change. Scan the final local site with [ZAP's passive baseline scan](https://www.zaproxy.org/docs/docker/baseline-scan/) as additional evidence, not as a substitute for permission tests.
7. Measure quality through required behavior, not a blanket code-coverage percentage. Every permission rule, publication boundary, and failure case in section 10 needs a focused positive and negative check. Report coverage as a diagnostic; do not add tests that simply repeat implementation details to raise a number.

## 3. Who can do what

1. A visitor can read current publications. If the contact module is installed, the visitor can submit its form. The visitor cannot read drafts, reviews, private images, or contact messages.
2. An editor can create, save, preview, and submit pages, layouts, menus, and posts; the editor can upload images. An editor cannot approve or publish, restore or unpublish, manage accounts, or read contact messages.
3. An owner can do editor work and can review, publish, restore, unpublish, manage users and keys, and read or delete contact messages. A new page draft goes live only after the owner approves that **exact saved version**.
4. An agent key can do only what both its named scope and its linked account's **current** role allow. A revoked or expired key, a disabled account, or a missing scope must fail on the next request.
5. Use these exact scopes: `pages:read/write/submit/review/publish`, `layouts:read/write/submit/review`, `navigation:read/write/submit/review/publish`, `media:read/write`, `posts:read/write/submit/review/publish`, `contact:read/delete`, `site:manage`, `users:manage`, `users:grant-owner`, and `keys:manage`. In implementation, each slash-separated action is a separate named scope, such as `pages:read` and `pages:write`.
6. Give review, publish, contact, site, and account scopes only to keys linked to an owner. Require `users:grant-owner` as well when an agent creates, promotes, demotes, or disables an owner. An agent issuing another key cannot give more access than its own key and its account currently have.
7. Check permissions inside the service on **every private read and write**. Hiding a button in admin is useful for the interface but is not a security check.
8. Let Better Auth manage passwords, sessions, and key verification. Disable public signup. Create the first owner with a one-time local command. Let owners create editors with a temporary password shown once; require a personal password change before private work.
9. When an account is disabled or its role changes, revoke its sessions and keys. Let owners revoke individual sessions or keys. Disable accounts instead of deleting them so old content still shows who created it. Audit account and key changes without recording credentials.

### 3.1 Security rules

1. For each private operation, check who is calling, the account's present role, the agent key's scope if used, and access to the particular record. Never accept a role or scope sent in the request body.
2. Protect browser changes with Better Auth session and CSRF protection plus an origin check. Use secure, HTTP-only session cookies in production. Rate-limit sign-in and agent requests.
3. Validate every input on the server. Use parameterised SQL. Render editor text as text. Reject executable HTML, CSS, and JavaScript in page content.
4. Keep uploaded images private until they pass file checks and a current publication references them. Do not treat an uploaded filename as a storage path.
5. Keep passwords, raw keys, payment secrets, contact messages, and private drafts out of source control, logs, errors, screenshots, and review attachments. Show generated credentials once and allow revocation.
6. Back up the database and images before changing the schema. Prove a restore on a disposable installation. Keep contact messages private and remove them after 90 days.
7. Review dependencies and sensitive code at every stage. A successful localhost test is not approval for a production launch; hosting, TLS, trusted proxies, monitoring, and incident response require a separate deployment review.

## 4. The database

1. The finished core has **25 tables**. Nine cover login and infrastructure, five pages and public addresses, three layouts, and eight navigation, images, and settings. News adds four tables; contact adds one. A site without a module gets none of that module's tables, routes, or screens.
2. Treat the table names below as fixed. This repository starts with no SQL files and no database data. Create the core schema with numbered files `001` to `004`, then install optional module files `020` and `021` only when needed. A numbered SQL file creates or changes tables in the same PostgreSQL database. `zeus_migrations` records which files have run. Never edit a file after it has been applied.

### 4.1 Rules shared by the tables

1. Give every Zeus content record a unique, stable ID in UUID format. Better Auth uses text IDs for its records. An ID lets Zeus link a page to the correct versions even if the page title changes.
2. Record dates with time-zone information using PostgreSQL `timestamptz`. Every field ending `_at` uses that type. Fields ending `_by` identify a user with a text foreign key to `user`. In Zeus content tables, other fields ending `_id` are UUIDs except `user_id` and `actor_key_id`.
3. Store ordinary information in named columns. Use `jsonb` only for validated layout trees, approved image descriptions inside publication snapshots, and small audit details.
4. Make a field required (`NOT NULL`) unless its table description explicitly says it can be empty. Set creation and update times to `now()` by default. A nullable current-version pointer means that record has not reached that stage yet.
5. Let Zeus services check text lengths and other input rules. Let SQL enforce required fields, primary and foreign keys, uniqueness, allowed status values, and positive numbers.
6. Normally refuse to delete a record that another content record still uses (`ON DELETE RESTRICT`). Disable users instead of deleting them. Never update or delete saved versions or publication snapshots through CMS operations.
7. Write an `audit_events` record in the **same transaction** as each authenticated content change. Public contact submissions go into their own private table; later reading or deleting a submission is audited.
8. Make the database confirm that a pointer to a version or publication belongs to the **same page, post, layout, or menu group**. Add `UNIQUE(parent_id,id)` to the target table and a composite foreign key `(parent_id,pointer_id)` after both tables exist. Index foreign keys used for lists and public reads.
9. A visitor's page query follows the page's current publication pointer, never its draft pointer.

### 4.2 Login and infrastructure: nine core tables

Better Auth owns the exact definitions of its six tables in `db/001_identity.sql`. Generate and review those definitions against the installed, pinned Better Auth version before adding them to the file. Let the library handle credentials. Do not invent separate password or API-key tables.

1. **`user`:** identifies a person who can log in. Use `id text` as primary key, unique `email`, name, verified flag, library role/ban fields, and timestamps. Zeus reads that person's CMS role from `zeus_user_access`.
2. **`account`:** holds a password account or provider credentials. Use `id text` as primary key and `userId` as a foreign key to `user`; preserve provider, password hash or provider credential fields, and timestamps from Better Auth.
3. **`session`:** records a revocable human login. Use `id text` as primary key, a unique token, `userId` linked to `user`, expiry, and timestamps.
4. **`verification`:** supports Better Auth verification flows. Use `id text` as primary key, identifier, value, expiry, and timestamps.
5. **`apikey`:** records an agent credential. Use `id text` as primary key, key hash, `referenceId` linked by Zeus to an active user, permissions, enabled flag, expiry, and timestamps. Never store or return the raw key after its one-time display.
6. **`rateLimit`:** supports Better Auth login and key request limits. Use `id text` as primary key, a unique limit key, count, and last request time.
7. **`zeus_user_access`:** stores a person's current Zeus authority. Use `user_id text` as both primary key and foreign key to `user`, role `owner` or `editor`, `disabled boolean`, `must_change_password boolean`, and timestamps. No row means no CMS access.
8. **`audit_events`:** records what happened without storing page bodies, messages, or credentials. Use `id uuid` primary key, nullable actor user/key IDs, channel `admin/agent/bootstrap/system`, action, resource type and ID, small `detail jsonb`, and timestamp. Treat rows as append-only.
9. **`zeus_migrations`:** records which numbered SQL files have run. Use `name text` as primary key and `applied_at timestamptz`.

For each agent request, compare `apikey.referenceId` with a real active Zeus account and require both the key's scope and the account's current role. Show raw keys and temporary passwords only once through their intended private creation paths.

### 4.3 Pages and public addresses: five core tables

A **page** is the long-lived identity; a **draft version** is one saved edit; a **submission** is one exact version sent for review; a **publication** is a permanent copy of what went live; a **public route** is the address visitors use.

1. **`pages`:** give each page `id uuid` as primary key, `created_at`, and `updated_at`. Add nullable `current_draft_version_id uuid` and `current_publication_id uuid`; both must point to this same page. A new page has no public pointer.
2. **`page_draft_versions`:** insert a new row on every save and never edit it later. Use `id uuid` primary key; `page_id uuid` foreign key; positive `version_no` unique within the page; `path text` 1–200 characters; `title text` 1–160; `description text` 0–320; validated `tree_json jsonb`; `created_by text` foreign key to `user`; and `created_at`. Add unique `(page_id,id)` for same-page pointers.
3. **`page_review_submissions`:** freeze the version submitted for review. Use `id uuid` primary key, `page_id uuid`, `version_id uuid` tied to that page, status `pending/approved/rejected/published`, `submitted_by`, `submitted_at`, nullable `reviewed_by`, `reviewed_at`, `review_note`, and `rejection_reason`. A partial unique index permits only one pending or approved submission per page. Rejection needs a non-empty reason.
4. **`page_publications`:** keep a permanent copy of each live release. Use `id uuid` primary key; `page_id uuid` foreign key; positive `publication_number` unique per page; positive `source_revision`; nullable same-page `version_id`, `submission_id`, and `origin_publication_id` for a restore; the published `path`, `title`, `description`, and `tree_json`; nullable `published_by text` foreign key; and `published_at`. Never change snapshot fields. Add unique `(page_id,id)` for the current-publication pointer.
5. **`public_routes`:** reserve visitor addresses separately from drafts. Use `path text` primary key, `kind` `page` or `redirect`, `page_id uuid` foreign key, and `created_at`. A partial unique index permits only one live page route per page. A redirect stores the page ID and resolves to that page's current live address in one hop.
6. Allow a page path of `/` or lower-case segments separated by `/`, with letters, digits, and internal hyphens only. Maximum length is 200. Reject reserved prefixes, another page's live path, or an existing redirect source.
7. When a published path changes, create its new live route and turn the previous live route into a redirect in the same transaction. When unpublishing, remove the page's live route and redirects but keep its history. When restoring, create a **new** publication from an old snapshot, leave its draft alone, and return `409` if the old path is now occupied.

### 4.4 Reusable layouts: three core tables

1. **`layouts`:** identify a reusable design. Use `id uuid` primary key, `name text` 1–100 unique without regard to case, nullable `current_version_id` and `approved_version_id` tied to this layout, and creation/update timestamps.
2. **`layout_versions`:** keep each saved design as an immutable row. Use `id uuid` primary key, `layout_id uuid` foreign key, positive `version_no` unique per layout, validated `tree_json jsonb`, `created_by text` foreign key, and `created_at`.
3. **`layout_submissions`:** record an exact layout version sent to the owner. Use `id uuid` primary key, same-layout `layout_id uuid` and `version_id uuid`, `status text` limited to `pending/approved/rejected`, `submitted_by text`, `submitted_at`, nullable `reviewed_by text`, `reviewed_at`, `review_note text`, and `rejection_reason text`. Allow one pending submission per layout; require a reason for rejection.
4. On approval, point `layouts.approved_version_id` to the reviewed version. Applying a layout **copies** its tree into a new page draft. Later layout edits cannot change an existing saved or published page. A layout has no public URL of its own.

### 4.5 Navigation, images, and site settings: eight core tables

1. **`navigation_groups`:** identify menus such as `main` and `footer`. Use `id uuid` primary key, unique `group_key text`, nullable `current_draft_version_id uuid` and `current_publication_id uuid` tied to this group, plus `created_at` and `updated_at`.
2. **`navigation_versions`:** save each menu revision permanently. Use `id uuid` primary key, `group_id uuid` foreign key, positive `version_no` unique per group, `created_by text`, and `created_at`.
3. **`navigation_items`:** store the ordered entries of one menu version. Use `id uuid` primary key, `version_id uuid` foreign key, non-negative `position` unique within the version, `label text` 1–80, and either a `page_id uuid` foreign key or `external_url text` up to 2,000 characters. Exactly one destination is required; limit each version to 50 items.
4. **`navigation_submissions`:** send an exact menu version for owner review. Use `id uuid` primary key, same-group `group_id uuid` and `version_id uuid`, `status text` limited to `pending/approved/rejected/published`, `submitted_by text`, `submitted_at`, and nullable `reviewed_by text`, `reviewed_at`, `review_note text`, and `rejection_reason text`. Allow only one pending or approved submission per group.
5. **`navigation_publications`:** record each menu release permanently. Use `id uuid` primary key, same-group `group_id uuid`, `version_id uuid`, and `submission_id uuid`; positive `publication_number integer` unique per group; `published_by text` foreign key; and `published_at`. The group points to its current record.
6. **`media`:** record metadata for an image stored privately. Use `id uuid` primary key, unique generated `storage_key text`, JPEG/PNG/WebP MIME type, `size_bytes bigint` between 1 byte and 10 MiB, positive width and height, `alt_text text` up to 500, `decorative boolean`, and uploader/time. Keep image bytes immutable; image deletion is outside release 1.
7. **`page_publication_media`:** link a published page to each image it uses. Use `(page_publication_id,media_id)` as a composite primary key with foreign keys, plus `alt_text_snapshot text` and `decorative_snapshot boolean`. Public descriptions come from this publication snapshot, so later metadata edits cannot change old publications.
8. **`site_settings`:** keep one row with `id smallint` fixed at 1, `site_name text` 1–100, `default_title text` 1–160, `default_description text` 0–320, `updated_by text` foreign key, and `updated_at`. Only an owner or matching owner-scoped key may change it; audit the change.
9. Store an internal menu destination as a page ID so a later URL change does not break the menu. Hide an internal item publicly if its page is unpublished. Require HTTPS for external destinations.
10. Store images in private `.zeus-media` on localhost. Use Sharp to decode and re-encode allowed files, strip source metadata, discover the real format and dimensions, and generate a storage key. Never form a path from the uploaded filename.
11. Let a visitor fetch an image only if a **current** page or post publication references it. Require authentication for draft preview. Changing `media.alt_text` affects future publications, not the public description frozen in an earlier snapshot.

### 4.6 Optional modules: five tables

News and contact demonstrate the optional-module pattern. They are **not** required for every website. News creates four tables; contact creates one.

1. **`posts` (news):** identify each post. Use `id uuid` primary key, nullable `current_draft_version_id uuid` and `current_publication_id uuid` tied to this post, nullable unique `public_slug text`, plus `created_at` and `updated_at`.
2. **`post_versions` (news):** keep every saved post edit. Use `id uuid` primary key, `post_id uuid` foreign key, positive `version_no` unique per post, `slug text` 1–80, `title text` 1–160, `summary text` 0–500, validated `tree_json jsonb`, optional `cover_media_id uuid` foreign key, creator, and time. Never edit a saved version.
3. **`post_submissions` (news):** freeze a version for review. Use `id uuid` primary key, same-post `post_id uuid` and `version_id uuid`, `status text` limited to `pending/approved/rejected/published`, `submitted_by text`, `submitted_at`, and nullable `reviewed_by text`, `reviewed_at`, `review_note text`, and `rejection_reason text`. Allow one pending or approved submission per post.
4. **`post_publications` (news):** keep each public post snapshot. Use `id uuid` primary key, `post_id uuid` foreign key, positive `publication_number integer` unique per post, nullable same-post `version_id uuid`, `submission_id uuid`, and `origin_publication_id uuid`; published `slug text`, `title text`, `summary text`, `tree_json jsonb`, nullable `cover_media_id uuid`, `media_ids uuid[]` default empty, `media_alt_snapshots jsonb` default `{}`, nullable `published_by text`, and `published_at`. Never edit snapshot fields.
5. **`contact_submissions` (contact):** store a private form message. Use `id uuid` primary key; name 1–120, email up to 254, message 1–5,000; `source_hash text` containing a 64-character HMAC-SHA256 digest; `created_at`; and `delete_after = created_at + interval '2160 hours'`. Index `(source_hash,created_at)` for abuse checks and `delete_after` for removal.
6. Serve news at `/news` and `/news/{slug}`. Give posts the same draft, review, approval, and publication rules as pages. A post slug change replaces its public address; release 1 does not create an old-news-address redirect.
7. Store the image IDs and their public text descriptions in each post publication. Check that referenced media exists before publishing. Do not delete media records in this release.
8. Accept only name, email, and message from the public contact form. Do not store a raw IP address. Derive a contact rate-limit key from `AUTH_SECRET` using `zeus-contact-rate-limit`, hash the trusted source address with HMAC-SHA256, and store only the digest as `source_hash`.
9. On localhost, count all visitors as one source. Do not trust an address header supplied by a client. Allow no more than five submissions per source in ten minutes by querying `contact_submissions`.
10. Let only an owner or an explicitly scoped owner key list, read, or delete messages. Add `contact:purge` to remove records when `delete_after` arrives; audit IDs only. Demonstrate the command locally. Production scheduling and trusted-proxy configuration belong to deployment review. Do not add email notifications or export now.

### 4.7 Create the tables in this order

1. Create the numbered SQL runner. Before applying `001`, it creates `zeus_migrations` if absent. For each numbered file, it begins a transaction, runs that file, records its name, and commits. On failure, it rolls back and leaves the file unapplied. Running it again must skip files already recorded. After real content exists, back up the database before schema changes and prove a restore on a disposable database.
2. Create **`001_identity.sql`** for Better Auth's six tables, `zeus_user_access`, and `audit_events`. The runner creates the ninth infrastructure table, `zeus_migrations`. Define the audit channel values `admin`, `agent`, `bootstrap`, and `system` from the start. Create owner bootstrap and account services against this schema.
3. Create **`002_pages.sql`** for `pages`, `page_draft_versions`, `page_review_submissions`, `page_publications`, and `public_routes`. Create the final columns described above, including nullable draft/public pointers, path, description, versioned layout tree, approval links, redirects, publisher fields, same-page foreign keys, and unique indexes. A new page begins with no public pointer. Do not create temporary legacy columns.
4. Create **`003_layouts.sql`** for `layouts`, `layout_versions`, and `layout_submissions`, including same-layout pointers, foreign keys, and unique indexes.
5. Create **`004_navigation_media_settings.sql`** for five menu tables, `media`, `page_publication_media`, and `site_settings`. Insert the `main` and `footer` menu groups and the single settings row.
6. Add **`020_news.sql`** only to a site that installs news. It creates the four post tables, same-post foreign keys, and unique live-slug check.
7. Add **`021_contact.sql`** only to a site that installs contact. It creates `contact_submissions` and its source/time and deletion-date indexes. Separate numbers let either module install independently.
8. Test every core file on an empty disposable database. After stage 2, create sample drafts and publications, back up that database, restore it into another disposable database, and compare page count, publication count, public paths, and rendered public text. No old page data is imported into this project.

## 5. How content moves from draft to public

### 5.1 Pages

1. **Create:** insert a `pages` row and immutable draft version 1 together. Set its draft pointer only. No visitor address exists yet.
2. **Save:** require `expectedVersion` to match the current draft number. Lock the page, validate the input, insert version N+1, move only the draft pointer, and audit. If another edit won first, return `409` and save nothing.
3. **Preview:** let an authenticated editor, owner, or scoped agent read a chosen draft version. Set `Cache-Control: private, no-store`; do not index or publicly cache the result.
4. **Submit:** send only the current draft version for owner review. Make one pending submission pointing to that exact version. A later save creates a different version and does not change the submission. Do not allow another submission while one is pending or approved.
5. **Review:** show the exact submitted version and warn if a newer draft exists. The owner can approve with an optional note or reject with a required reason. The owner may reject a pending or approved submission before publication. A rejected version needs a new save before resubmission.
6. **Publish:** require an approved submission. In one transaction lock the page, recheck the owner's authority and the exact version, validate path/tree/images, create an immutable publication, move the public pointer, update live route and redirect, mark the submission published, write the audit event, and commit. From the image stage, add image snapshot rows in that transaction too. Any failure changes nothing.
7. **Revise:** allow a new private save while an older version is public. The public pointer does not move.
8. **Unpublish:** let an owner clear the public pointer and remove that page's live route and redirects in one audited transaction. Keep drafts and publication history.
9. **Restore:** let an owner choose an old publication. Validate its path, create a **new** publication copying that snapshot, move the public pointer and route, and audit in one transaction. Do not change the draft. The owner's restore action is its recorded approval; it does not reuse a draft submission.
10. **Render:** for a visitor, start with `public_routes(kind=page)`, follow the page's current publication pointer, and render that snapshot only. Public metadata, sitemap, and image access use the same current-publication view. An old address redirects by page ID to the current address in one hop.

### 5.2 Layouts, menus, news, images, and contact

1. For a layout, save permanent versions, submit one exact version, and let an owner approve or reject it. Copy only an approved layout into a page draft. The copy stands alone after that.
2. For a menu, save a permanent ordered version, submit it, get owner review, and publish the approved version. Public menus resolve page IDs to their current public paths and omit unpublished pages.
3. For a news post, use the same exact-version review and publication rules as a page. Serve it through `/news` routes. Do not create old-slug redirects in release 1.
4. For an image, keep its bytes and metadata private until a current page or post publication references it. When the last current reference disappears, public delivery returns `404`. An alt-text edit changes future publications only.
5. For contact, validate and rate-limit the public form. Keep messages private. Let only an owner or properly scoped owner key read or delete them. Remove them at 90 days and audit IDs only.

## 6. Visual page builder

1. Use one versioned layout format for pages, posts, and reusable layouts: `{ "schemaVersion": 1, "nodes": [...] }`. Give every node a UUID `id`, known `type`, `nodeVersion: 1`, exact `props`, and a `style` object. Container nodes also have `children`.
2. Reject fields or widget types Zeus does not know. Allow at most 100 nodes, nesting depth 6, and 64 KiB of serialised JSON. Do not store editor-supplied HTML, JavaScript, CSS, or `javascript:` links.
3. Provide a **hero** with heading 1–160 characters, body up to 2,000, optional image ID, and optional button label 1–80 plus destination.
4. Provide a **text section** (`textSection`) with 1–5,000 characters of plain text. It is the smallest built-in page section.
5. Provide a **text-and-image section** (`textImage`) with heading 1–160, text 1–5,000, an image ID, and image position left or right.
6. Provide **cards** with optional heading up to 160 and 1–6 cards; each card has title 1–120, body up to 1,000, and optional destination.
7. Provide a **gallery** with 1–12 image IDs and optional heading up to 160.
8. Provide a **call to action** (`callToAction`) with heading 1–160, body up to 1,000, and button label 1–80 plus destination.
9. Provide `row` and `column` containers with 1–12 children. A row has 1–4 desktop columns and one mobile column. Provide a `grid` with 1–12 children, 2/3/4 desktop columns, and 1/2 mobile columns.
10. Inside a container, provide `heading` (text 1–160; level 2–4), `text` (1–5,000), `image` (image ID), and `button` (label 1–80 and destination).
11. At the page root, allow `hero`, `textSection`, `textImage`, `cards`, `gallery`, `callToAction`, `row`, `column`, or `grid`. Inside containers, allow another container or a heading, text, image, or button. A later registered widget may declare additional allowed parent types.
12. A button destination is **either** an internal page ID **or** an HTTPS URL. Require exactly one. Allow style choices only from these lists: spacing `none/sm/md/lg`, width `narrow/normal/wide/full`, alignment `start/center/end`, background `default/muted/accent`. Every node supplies all four values.
13. Reject duplicate node IDs. Check every referenced image and page ID on the server. Before publication, require alt text for informative images; decorative images may have empty alt text.
14. Implement built-in sections through a registry keyed by `(type,nodeVersion)`. Every widget supplies a server-side props schema, allowed parent types, a referenced-media extractor, a safe public renderer, and an admin editor control. Keep server schema and renderer separate from the client editor.
15. Validate both human and agent edits against that same registered schema. A site may register a new source-controlled widget without editing `src/lib/zeus.ts`; an unknown widget fails. Keep an old widget version available while a saved draft, layout, or publication uses it. An editor cannot enter executable widget code in admin.
16. Give the admin Add, Edit, Move up, Move down, Duplicate, and Remove controls usable by keyboard. Desktop and mobile previews use the public renderer with private draft data. Let an editor make a row/column/grid layout, submit it, and reuse its approved version. Add drag-and-drop only after the basic controls work.

## 7. Admin and agent operations

1. Put every agent route under `/api/agent/v1` and require `Authorization: Bearer <key>`. Give admin the equivalent task and make both call the same service. Never accept a claimed role or scope from the request body.
2. Use JSON for ordinary operations and multipart upload for images. Reject unknown JSON fields. List requests use `limit` 1–50, default 20, and an opaque cursor ordered by creation time and ID.
3. Return `401` for missing/invalid credentials, `403` for inadequate permission, `404` for missing or hidden data, `409` for a stale version or occupied path, `422` for invalid fields, `429` for rate limits, `400` for malformed JSON, and `500` with a generic message for internal errors.
4. A read scope allows reads only. A write scope allows the named edit. Review scopes allow approve or reject. Publish scopes allow publish, unpublish, or restore. The linked account must still have the right role.

### 7.1 Pages

1. List or create pages with `GET /pages` and `POST /pages`. Creation receives path, title, description, and tree. Require `pages:read` or `pages:write` respectively.
2. Read or save one page with `GET /pages/{id}` and `PUT /pages/{id}`. Saving receives path, title, description, tree, and `expectedVersion`. Require `pages:read` or `pages:write`.
3. Preview one saved version with `GET /pages/{id}/versions/{versionId}`. Require `pages:read` and return a private, no-store response.
4. Submit the current `versionId` with `POST /pages/{id}/submissions`. Require `pages:submit`.
5. Give owners a queue and exact-version view with `GET /page-submissions` and `GET /page-submissions/{id}`. Require `pages:review`.
6. Let an owner approve with optional note, reject with reason 1–2,000 characters, or publish that exact approved submission through `POST /page-submissions/{id}/approve`, `POST /page-submissions/{id}/reject`, and `POST /page-submissions/{id}/publish`. Require `pages:review` for review and `pages:publish` for publication.
7. Read history, unpublish, or restore through `GET /pages/{id}/publications`, `POST /pages/{id}/unpublish`, and `POST /pages/{id}/restore`. Restore receives `publicationId`. Require `pages:read` for history and owner `pages:publish` for changes.

### 7.2 Reusable layouts

1. List, create, read, or save a layout with `GET /layouts`, `POST /layouts`, `GET /layouts/{id}`, and `PUT /layouts/{id}`. Save name/tree with `expectedVersion`. Require `layouts:read` or `layouts:write` according to the action.
2. Preview a private version or submit its exact ID with `GET /layouts/{id}/versions/{versionId}` and `POST /layouts/{id}/submissions`. Require `layouts:read` or `layouts:submit`.
3. Review an exact submitted layout with `GET /layout-submissions`, `POST /layout-submissions/{id}/approve`, and `POST /layout-submissions/{id}/reject`. Rejection needs a reason. Require owner `layouts:review`.
4. Copy an approved layout into a new page draft with `POST /pages/{id}/apply-layout`. Receive `layoutId`, approved `versionId`, and page `expectedVersion`. Require `pages:write` and `layouts:read`.

### 7.3 Menus, images, and settings

1. Read a menu, save ordered items with `expectedVersion`, or privately preview a menu version with `GET /navigation/{groupKey}`, `PUT /navigation/{groupKey}`, and `GET /navigation/{groupKey}/versions/{versionId}`. Require `navigation:read` or `navigation:write`.
2. Submit the current menu `versionId` with `POST /navigation/{groupKey}/submissions`. Require `navigation:submit`.
3. Give owners a menu queue and approve, reject, or publish operations with `GET /navigation-submissions`, `POST /navigation-submissions/{id}/approve`, `POST /navigation-submissions/{id}/reject`, and `POST /navigation-submissions/{id}/publish`. Rejection needs a reason. Require owner `navigation:review` or `navigation:publish` according to the action.
4. List images, upload a multipart image, or change its alt text/decorative status with `GET /media`, `POST /media`, and `PATCH /media/{id}`. Require `media:read` or `media:write`.
5. Read or update site name, default title, and description with `GET /site-settings` and `PUT /site-settings`. Require owner `site:manage`.

### 7.4 Optional module operations

1. When news is installed, list/create/read/save posts with `GET /posts`, `POST /posts`, `GET /posts/{id}`, and `PUT /posts/{id}`. Save slug, title, summary, tree, cover, and `expectedVersion`. Require `posts:read` or `posts:write`.
2. Preview a post version or submit its exact current `versionId` through `GET /posts/{id}/versions/{versionId}` and `POST /posts/{id}/submissions`. Require `posts:read` or `posts:submit`.
3. Let an owner review and publish a post through `GET /post-submissions`, `POST /post-submissions/{id}/approve`, `POST /post-submissions/{id}/reject`, and `POST /post-submissions/{id}/publish`. Rejection needs a reason. Require owner `posts:review` or `posts:publish` according to the action.
4. Let an owner read post history, unpublish, or restore through `GET /posts/{id}/publications`, `POST /posts/{id}/unpublish`, and `POST /posts/{id}/restore`. Restore receives `publicationId`. Require `posts:read` for history or owner `posts:publish` for changes.
5. When contact is installed, list/read/delete messages through `GET /contact-submissions`, `GET /contact-submissions/{id}`, and `DELETE /contact-submissions/{id}`. Require owner `contact:read` or `contact:delete`; lists use cursor and limit.

### 7.5 Accounts, public routes, and responses

1. List/create users or change role/disabled status with `GET /users`, `POST /users`, and `PATCH /users/{id}`. Require owner `users:manage`; owner-target changes additionally require `users:grant-owner`.
2. List or revoke a user's sessions with `GET /users/{id}/sessions` and `DELETE /users/{id}/sessions/{sessionId}`. Require owner `users:manage`.
3. List, issue, or revoke agent keys with `GET /keys`, `POST /keys`, and `DELETE /keys/{id}`. Require owner `keys:manage`; return a newly issued raw key once.
4. Reset a password with `POST /users/{id}/reset-password`. Generate a temporary password, revoke sessions and keys, require a password change, and return the password once. Require owner `users:manage` and also `users:grant-owner` for an owner target.
5. Provide `/admin/pages`, `/admin/review`, `/admin/layouts`, `/admin/navigation`, `/admin/media`, `/admin/settings`, and `/admin/users`. Add `/admin/news` and `/admin/contact` only if installed. Show only installed modules in the sidebar.
6. Add public `/news`, `/news/{slug}`, and `/contact` only if their modules are installed. `GET /media/{id}` serves currently referenced images only. `GET /sitemap.xml` lists current public pages and posts only.
7. Do not create a direct-publication agent route that bypasses owner review.
8. On a successful create or save, return IDs and the new version number. On submission, return immutable version ID and status. On publication, return publication ID and public path. A `409` may include the current version number but not private content. Identify bad fields without echoing secrets; show the same domain error in ordinary language in admin.

## 8. Optional modules and future extensions

1. Keep news and contact as inactive source templates outside active routes and `db/`. Each template contains its service, admin screen/sidebar entry, agent and public route wrappers, SQL file, focused checks, and a small manifest. Develop them in a disposable installation that has the module enabled.
2. The manifest names a unique module ID and version, compatible Zeus core version, reserved public/admin/agent paths, capability scopes and owner-only flags, SQL filenames, and widget types. The base site remains free of optional routes and tables.
3. After both example modules work, add `scripts/module-add.mjs` and support `node scripts/module-add.mjs news` and `node scripts/module-add.mjs contact`. Check duplicate IDs, route collisions, SQL filename collisions, and incompatible core versions before changing the site.
4. The command copies the chosen route wrappers and numbered SQL file into the active site. Update source-controlled `src/site/modules.ts` and the build-time capability/widget registries. Running it twice for one module makes no further change. It does not remove a module or load code at runtime. News and contact add no new dependency.
5. Test four clean sites: neither module, news only, contact only, and both. Inspect compiled routes, sidebar, agent routes, and real database tables. A missing module contributes none of those things. Installing a module later creates only its own tables and cannot change core approval rules.
6. A future plugin may be a reviewed source package following the same manifest and build-time installation path. It may add its own tables, services, screens, routes, scopes, and widgets. Its entry points still use Zeus authentication and service helpers. Install any new dependency only in the site's lockfile.
7. If a removal command is built later, refuse removal while the module has data or saved publications that use its widgets. Do not promise a runtime plugin marketplace in this release.
8. A future ecommerce plugin would own catalog, cart, order, inventory, and payment-adapter rules separately. Product display may use registered widgets, but orders and payments need their own workflow, not page drafts. Write a separate ecommerce brief to decide payment provider, currencies, tax, stock, and refunds before implementing it. Zeus core gets no commerce tables now.

### 8.1 Extension security

1. Treat plugin source as **trusted application code**. A manifest checks names and compatibility; it does not make malicious code safe. Review plugin source, SQL, routes, scopes, dependencies, and outbound calls before installing it. Pin dependencies and run security checks. A marketplace for untrusted plugins needs a different isolation design. [OWASP supply-chain guidance](https://cheatsheetseries.owasp.org/cheatsheets/Software_Supply_Chain_Security_Cheat_Sheet.html).
2. Give a plugin route no automatic user authority. Check login, operation scope, and access to the named record. Keep owner-only scopes owner-only. A manifest cannot override Zeus publication or identity services. Test each route with no credential, an editor, a limited agent key, and an owner. [OWASP API authorisation testing](https://wstg.owasp.org/latest/4-Web_Application_Security_Testing/12-API_Testing/02-API_Broken_Object_Level_Authorization/).
3. Treat widget content as untrusted. Accept only registered widget versions and validated props; check tree size, nesting, links, and images; render text safely. Admin editors cannot upload executable widget code. Keep old renderer versions while saved publications need them.
4. Before accepting payments, run a separate security review. Use a payment provider's hosted page so Zeus does not collect or store card numbers. Authenticate payment webhooks; retries must not create duplicate orders or charges. Compute price and stock on the server, limit customers to their own orders, and audit refunds/manual changes. Hosted payment still leaves the site and redirect path in scope. [PCI SSC outsourced-payment guidance](https://www.pcisecuritystandards.org/faqs/1439/).

## 9. Build sequence and review gates

1. **Approve the plan.** Review the 30 named tables, field rules, operations, and stage boundaries. Record amendments before giving an agent a build task. A reviewer should be able to explain how a page is submitted and published, and what each SQL file creates. Do no feature coding at this gate.
2. **Local base and accounts.** Create the Next.js project, package scripts and lockfile, PostgreSQL Compose file, environment template, SQL runner, `001_identity.sql`, owner bootstrap, local backup/restore scripts, the restricted-import lint rules from section 2.1, and the QA commands from section 10.1. From a fresh checkout run `npm ci`, `npm run setup:local`, `docker compose up -d db`, `npm run db:migrate`, and `npm run owner:bootstrap`. Verify owner/editor login, sessions, account disablement, scoped keys, and audit. Stop for account-stage review.
3. **Pass the account stage when** owner and editor sign in separately, an editor cannot publish or grant owner, a revoked session/key fails immediately, one-time secrets do not appear later, `001_identity.sql` applies exactly once, and an account/database backup restores on a disposable local installation.
4. **Page workflow.** Add `002_pages.sql`. Implement the version-1 `textSection` validator, then create, save, preview, submit, approve/reject, publish, unpublish, and restore services in that order. Add admin, agent routes, and public rendering together. Do not create a direct-publication bypass. Stop for page-stage review.
5. **Pass the page stage when** saving N+1 while N is submitted leaves the review on N; only approved N publishes; a path conflict or denied write changes nothing; restore adds a new publication without changing the draft; and a database backup restores page counts, publication counts, public paths, and rendered public text correctly.
6. **Visual builder and layouts.** Add `003_layouts.sql`. Build widget schemas, safe renderers, and editor registries; register built-in sections. Add full tree validation, keyboard controls, desktop/mobile preview, immutable layouts, owner review, and copy-to-page. Add admin and agent operations together. Until images arrive in the next stage, demonstrate with text and containers and do not publish image nodes. Stop for builder review.
7. **Pass the builder stage when** an editor and agent each make and reuse a responsive layout on two pages, receive the same validation errors, later shared-layout edits do not change publications, and a person checks keyboard operation and mobile preview.
8. **Menus, images, and site design.** Add `004_navigation_media_settings.sql`. Build menu versions/review/publication, private uploads and public image checks, settings, theme tokens, sitemap, and a service-business site through CMS content. Stop for site-stage review.
9. **Pass the site stage when** menu edits remain private until owner publication, unpublished pages are absent from menus/sitemap, draft-only images return 404 publicly, path changes keep internal links and redirect old addresses, and a clean installation has the final core schema.
10. **Optional module examples.** Build news with `020_news.sql`, then contact with `021_contact.sql`. Give both matching admin/agent/public operations, manifests, and checks. Add `module-add` after both work; build capability registry from core plus installed module declarations. Review each module's code, SQL, scopes, and dependencies. Test all four installation combinations. Stop for module review.
11. **Pass the module stage when** news needs exact-version owner approval, contact messages are private, rate-limited, and removable at 90 days, missing modules add no routes/screens/scopes/tables, and installing either does not alter core publication rules.
12. **Three-site local evaluation.** From separate clean installations build a service business, news publication, and portfolio/organisation. Vary theme, layouts, menus, and modules without changing CMS core. Add a site-specific `testimonial` widget through the registry. Repeat representative tasks as a human and as an agent; back up and restore database and images.
13. **Pass the evaluation when** all three sites run locally, an editor makes and reuses a layout, the testimonial widget saves/previews/publishes without changing `src/lib/zeus.ts`, public content uses approved snapshots only, and another developer can repeat setup and recovery from instructions.
14. Record real measurements: setup time, changed core/site/module files, dependency count, build time, local memory, agent tokens, manual corrections, and completed tasks on a stated machine. Do not estimate or invent results.
15. For the service-business site, manage home, services, about, and contact content through Zeus. For news, manage editorial pages and published posts. For portfolio/organisation, manage home, work/project pages, and images through the core builder rather than a new listings module. Give each installation its own database and media directory.

## 10. What to check at each stage

1. **Permissions:** call private admin actions and agent routes with no credential, an editor, an owner, and a limited key where relevant. A denied operation changes nothing.
2. **Draft privacy:** save a new draft and inspect public HTML, metadata, sitemap, menus, and image URLs. Only current publication values appear.
3. **Exact-version approval:** submit N, save N+1, approve N, and publish N. The reviewer and visitor must receive N, never N+1.
4. **Simultaneous edits:** send two saves with the same `expectedVersion`. One succeeds; the other returns `409`; no edit is silently lost.
5. **All-or-nothing publishing:** force an error before commit. Publication pointer, route, image links, and audit remain unchanged.
6. **Builder safety:** reject unknown node types/fields, duplicate IDs, excessive size/depth, unsafe URLs, invalid images, and unapproved style values through both human and agent paths.
7. **Credential safety:** revoke or disable a user, key, or session, then retry a privileged action. It fails, and no secret appears in logs or responses.
8. **Optional features:** build none, news only, contact only, and both; inspect actual routes and tables.
9. **Extensions:** install the testimonial widget and both example modules through their manifests. Core publication services stay unchanged; a site without a module stays free of it.
10. **Extension security:** reject duplicate manifest IDs/routes/SQL filenames or undeclared owner scopes. Deny unregistered widgets and module routes without the required scope and record access.
11. **Recovery:** restore a database and image backup to a disposable installation and verify pages and images.
12. **Architecture:** lint must reject a route or Server Action that imports a content repository directly, UI code that imports database code, and core services that import optional modules or site UI. Review the changed files for duplicate rules, unrelated responsibilities, unused code, and circular imports.
13. For every code stage run the automated commands in section 10.1 and the focused checks for that stage. Extend tests as features arrive. Record each exact command and result, not merely “tests passed.”
14. Write a short review note with changed files; SQL file numbers and created tables/fields; the service/data/UI boundaries changed; new dependencies and their reasons; database and public-output checks; commands/results; a human and agent demonstration; screenshots for visual work; and remaining limits. Send the note and attachment through Element. Keep `.env.local`, passwords, raw keys, personal data, and contact messages out of the note.
15. Begin the next stage only when its review is accepted. The agent supplies evidence; a human decides.

### 10.1 How the QA automation runs

1. In the first code stage, add package scripts named `typecheck`, `lint`, `format:check`, `test:unit`, `test:db`, `test:e2e`, `test:a11y`, `build`, `qa:fast`, and `qa:stage`. Also add `test:api` when the first agent route is built. Keep these names stable so both local development and CI call the same commands.
2. `qa:fast` runs type checking, lint, formatting, unit tests, database tests, a production build, and `npm audit --audit-level=high`. Run it on every proposed code change. The database tests create their own data in an isolated PostgreSQL database and clean it up; they never use a developer's content database.
3. `qa:stage` runs `qa:fast`, then starts the built app against disposable data and runs Playwright end-to-end and accessibility checks, plus API checks after agent routes exist. It fails if any check fails. Run it before every stage review. Capture Playwright traces on failure, but keep credentials and private content out of saved artifacts.
4. The repository's CI job runs `npm ci`, starts a disposable PostgreSQL 17 service, applies the approved SQL files, and runs `npm run qa:fast` for every proposed change. Run `npm run qa:stage` on the stage-review build. Use a test-only environment with generated credentials; do not copy `.env.local` or production data into CI. A change cannot be presented as passing if the CI job is red or skipped.
5. When `/api/agent/v1` begins, `test:api` checks the OpenAPI file and makes authenticated requests to the running app. Verify `401` without a credential, `403` for a valid credential lacking authority, `409` for a version/path conflict, and the documented success response. Add new operations to the description and tests in the same feature slice.
6. `test:a11y` runs axe on the admin login, page edit/review, builder, and representative public pages as they exist. At the builder stage, a person also completes create, reorder, preview, and submit with a keyboard. Record manual findings and fixes in the stage note.
7. At the three-site evaluation, run the ZAP passive baseline against a disposable local site and review its report. Repeat backup and restore and the four optional-module combinations from section 10. Keep a list of any accepted warning with its reason; do not hide a warning by disabling the whole scan.

## 11. Rules for the development agent

1. Read this plan before changing code. Before editing Next.js routes or Server Actions, read the relevant guide installed in `node_modules/next/dist/docs/`; use that version's guidance rather than remembered APIs.
2. Work on one approved stage at a time. Use the table and operation names in this plan. If current code differs, preserve data, report the difference, and get it reviewed rather than silently changing the product decision.
3. Authenticate and check current authority inside the service for every private read and write. Admin and agent requests use the same validator and service. Keep handlers out of content tables; keep domain services out of UI code. Use parameterised SQL and render editor text as text.
4. Never edit an applied numbered SQL file. Add the next approved file, back up before applying it, and verify stored data after it runs.
5. Keep optional modules and widgets in the build-time registries. Avoid dependencies a site does not need. Do not add a runtime plugin loader.
6. Stop at each review gate and report evidence. Human review decides whether the stage is complete.

## 12. Short meanings of technical terms

1. **Schema:** the database tables, fields, links, and checks.
2. **SQL change file:** a numbered file that creates or updates the schema. The repository command calls these files “migrations.”
3. **UUID:** a long, unique ID format used to keep records distinct.
4. **Draft version:** a saved copy that authorised people can preview privately.
5. **Submission:** one specific draft version sent for owner review.
6. **Publication:** a permanent copy of what the website showed publicly.
7. **Current pointer:** an ID identifying the active draft or public publication.
8. **Transaction:** a group of database changes that all succeed together or all fail together.
9. **Module:** an optional, source-controlled feature with its own routes, services, and tables.
10. **Widget:** a registered page element with checked content, an editor control, and a safe renderer.
11. **Plugin:** a future reviewed module package installed when the site is built.
12. **Agent key scope:** a named operation an agent key may request, also limited by its linked person's current role.
