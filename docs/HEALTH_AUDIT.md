# Phase 0: Codebase Health Audit

**Repository:** `Neel1292/backend-cli`  
**Audited branch:** `development`  
**Audit branch:** `chore/phase-0-health-audit`  
**Scope:** Static review of the repository tree, package metadata, CLI source, generator, Express template, tests, and maintainer documentation.

## 1. Executive summary

The project has a small and understandable architecture. The CLI, argument validation, project generator, template, and tests are separated into focused areas. The current implementation also has an important safety measure: it refuses to overwrite files by using exclusive file creation.

The next step should be reliability work before adding more templates or integrations. In particular, verify the published package on clean machines, improve end-to-end coverage, and establish continuous integration.

**Audit limitation:** This is a source-level review of the GitHub `development` branch. Tests were not executed in this audit, and the published npm tarball was not downloaded or smoke-tested here. Findings that require runtime or registry verification are marked accordingly.

## 2. Findings

### H-01 — CLI executable permission needs verification

**Priority:** High  
**Area:** `bin/cli.js`

The Git tree currently records `bin/cli.js` with mode `100644` rather than an executable file mode. npm CLI packages generally need their bin entry to be executable on POSIX systems.

**Impact:** The command may work through npm-generated Windows shims but can fail with a permission error on Linux or macOS, depending on the published tarball metadata.

**Recommended action:**
- Check the actual published tarball using `npm pack --dry-run` and inspect the packaged bin file mode.
- If it is not executable, commit the executable bit (`chmod +x bin/cli.js`) and verify the packed artifact before the next release.
- Add a packaging check to the release checklist.

**Status:** Source metadata observation; published artifact behavior not yet verified.

### M-01 — Generator can leave a partially created project after a write failure

**Priority:** Medium  
**Area:** `src/generators/project.js`

The generator creates the destination and writes files one by one. If a later file write fails, the function throws an error but does not remove files that it already created.

**Impact:** A failed generation can leave a partially populated directory. A retry may then be blocked because the directory is no longer empty.

**Recommended action:**
- Define safe rollback behavior for files created by the current generation attempt.
- Never remove files that existed before generation.
- Add tests that simulate a write failure partway through generation.
- Keep the existing exclusive-create behavior to protect user files.

### M-02 — CLI orchestration is not covered by automated tests

**Priority:** Medium  
**Area:** `test/`, `src/commands/create.js`, `bin/cli.js`

Current tests cover argument parsing, validation, template generation, and protection against overwriting an existing file. They do not directly exercise the full CLI command flow.

**Recommended action:**
Add integration tests for:
- Help and version output.
- Missing project name and unknown options.
- Existing non-directory destination.
- Existing non-empty directory remains unchanged.
- Existing empty directory confirmation and cancellation.
- Non-interactive execution against an existing empty directory.
- Successful CLI invocation with the default and custom port.
- Correct non-zero exit behavior for failures.

### M-03 — No continuous integration workflow is present

**Priority:** Medium  
**Area:** `.github/workflows/`

The repository tree does not currently contain a GitHub Actions workflow.

**Impact:** Pull requests do not have a repository-defined automated test gate.

**Recommended action:**
- Add a CI workflow for pull requests and pushes to the maintained branches.
- Run `npm test` on supported Node.js versions, starting with Node 18, 20, and 22.
- Add a package-content validation step.
- Keep publishing separate from ordinary CI until release checks are established.

### M-04 — Generated application needs a repeatable smoke test

**Priority:** Medium  
**Area:** `templates/express/`

The generated app has a useful modular baseline: configuration, routes, controllers, middleware, and a health endpoint. Existing generator tests inspect some generated files, but they do not install the generated dependencies, start the server, and call the health endpoint.

**Recommended action:**
- Generate a project in a temporary directory during an integration test.
- Install dependencies in a controlled CI job.
- Start the generated server and verify `GET /api/health`.
- Verify both the default port and a custom port.
- Ensure the test process is always cleaned up.

### L-01 — Package entry metadata should be reviewed

**Priority:** Low  
**Area:** `package.json`

The package declares `main` as `src/commands/create.js`, while its primary public interface is the executable in `bin/cli.js`.

**Recommended action:** Decide whether the package intends to expose a programmatic Node.js API. If not, consider whether the `main` field is needed; if yes, document and test that API. Do not change it without confirming compatibility expectations.

### L-02 — Keep generated environment-file behavior explicit

**Priority:** Low  
**Area:** `templates/express/.env`, `templates/express/.env.example`

Both files currently contain the same non-secret defaults, and the generated project's `.gitignore` ignores `.env`.

**Recommended action:**
- Keep `.env.example` as the committed template for documented defaults.
- Decide whether a generated `.env` should also be created automatically.
- Ensure no real credentials or secrets are ever included in templates.
- Document how users should create and manage environment-specific values.

## 3. Existing strengths to preserve

- CLI, command orchestration, validation, and generator responsibilities are separated.
- Project names and ports are validated before generation.
- The CLI refuses to overwrite a non-empty destination.
- Existing files are protected by exclusive-create writes.
- The current template includes Helmet, CORS, request logging, not-found handling, centralized error handling, and a health route.
- The package declares Node.js 18 or later and uses the built-in Node.js test runner.
- Maintainer documentation already describes architecture, development, and release practices.

## 4. Recommended implementation roadmap

### Phase 0A — Verify the published artifact
1. Confirm the current npm registry version.
2. Inspect the published package contents and bin executable mode.
3. Install the package in a clean temporary directory on Windows.
4. Smoke-test project generation, dependency installation, server startup, and the health endpoint.
5. Record any platform-specific failures before changing code.

### Phase 0B — Reliability and test coverage
1. Fix any confirmed packaging or executable-permission issue.
2. Add CLI integration tests.
3. Add generator failure/cleanup tests.
4. Add generated-app smoke tests.
5. Preserve all existing destination safety guarantees.

### Phase 0C — Continuous integration
1. Add GitHub Actions CI.
2. Test supported Node.js versions.
3. Validate package contents on pull requests.
4. Require successful checks before merging.

### Phase 1 — CLI experience improvements
1. Consider a non-interactive `--yes` option with safe destination rules.
2. Improve actionable error messages.
3. Keep all CLI prompts, confirmations, help text, errors, documentation, and pull request content in English.
4. Add tests for every user-visible CLI interaction.

### Phase 2 — Template expansion
Only after the current Express template is stable:
1. Evaluate an Express TypeScript template.
2. Evaluate optional database integrations.
3. Evaluate optional authentication scaffolding.
4. Keep each template independently testable and documented.

### Phase 3 — Release and open-source maturity
1. Automate release validation.
2. Evaluate npm Trusted Publishing and provenance.
3. Keep changelog and package version updates aligned.
4. Gather user feedback before introducing larger features.

## 5. Suggested acceptance criteria for the first implementation PR

- Existing CLI usage remains backward compatible.
- No existing destination files are overwritten or deleted.
- Tests cover success, cancellation, invalid input, and failure paths.
- Generated Express app starts and its health endpoint responds successfully.
- CI passes on the supported Node.js matrix.
- Package contents and executable metadata are verified.
- All prompts and user-facing messages remain in English.
- README, architecture, development, and release documentation are updated where behavior changes.

## 6. Explicitly out of scope for this audit PR

- No application source-code changes.
- No dependency upgrades.
- No new templates or database integrations.
- No npm version bump or publish.
- No merge into `development`.

This PR records the audit and proposed roadmap only. Implementation work should be split into focused `fix/*`, `feat/*`, or `chore/*` branches and submitted as separate pull requests for maintainer review.
