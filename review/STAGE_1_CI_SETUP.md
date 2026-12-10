# Zeus Stage 1 CI setup on Phabricator

**Status:** Prepared for server setup, 10 December 2026. No remote build result has been observed. Local `npm run qa:stage` passed.

## Why this is needed

The `zues` Git repository is hosted in Phabricator. A `.github/workflows` file does not create a job on this host, so it has been removed. Phabricator's Harbormaster can show a build result for a commit when a build plan and trigger are configured on the server. That configuration needs access to the Phabricator administration and build worker; it cannot be activated by pushing a file to this repository.

The build-plan and trigger steps follow the [Phabricator Harbormaster guide](https://secure.phabricator.com/book/phabricator/article/harbormaster/) and its [Drydock working-copy example](https://secure.phabricator.com/T10246).

## Build worker

Use a disposable, dedicated Linux worker with Node.js 22.23.1, npm, Git, Docker Engine, Docker Compose with `up --wait`, and access to the npm registry. It must be allowed to start PostgreSQL 17 in Docker. Run one Zeus build at a time on this worker because the local Compose file binds `127.0.0.1:55432`. Do not put production data or credentials on the worker. The setup command generates test-only credentials in the worker's private home directory.
Destroy the worker after each build so those test-only credentials do not persist between runs.

## Configure in Phabricator

1. Create a Drydock working-copy resource for the `zues` repository on that worker.
2. Create a Harbormaster build plan named **Zeus fast QA**. Add a **Lease Working Copy** step using that resource, then a **Drydock: Run Command** step using the lease artifact. Authorize the build plan to use the resource.
3. Run this command from the leased working-copy directory:

   ```bash
   bash scripts/ci-check.sh fast
   ```

   The script checks the Node version, installs locked packages, generates test-only credentials, starts PostgreSQL, applies the schema, runs `qa:fast`, and removes the test database volume on exit. It refuses an existing `.env.local` so a build cannot use a developer's or production credentials.

4. Create a Herald rule for commits in the `zues` repository on `master` with the action **Run build plans → Zeus fast QA**.
5. Run the plan manually on the current `master` commit and record the Harbormaster build URL and result in `STAGE_1_REVIEW.md`. Then push a small documentation change and confirm the rule starts a second build automatically.
6. For the Stage 1 review build, run `bash scripts/ci-check.sh stage` on a disposable worker and record that build URL and result too. Stage mode includes `qa:fast` plus browser, API, accessibility, and restore checks.

Stage 1 remains a review candidate until those remote results are visible and the human reviewer accepts the stage. A local passing command is evidence of the code's behavior, but does not prove that repository CI is active.
