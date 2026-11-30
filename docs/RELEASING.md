# Release Guide

For maintainers publishing `create-server-setup`.

## Release branch flow

1. Develop changes on focused `feat/*`, `fix/*`, or `chore/*` branches.
2. Open pull requests into `development`; required CI checks must pass.
3. Promote the reviewed and tested commit from `development` to `staging` using a pull request.
4. Validate the staged candidate, including generated-project smoke tests and security review.
5. Promote the exact approved staging commit to `production` using a pull request.
6. Update the package version and changelog on the release candidate before merging to `production`.
7. After the production commit is approved and merged, create and push the matching annotated Git tag, for example `v1.2.0`.

Do not merge or tag an unverified candidate. Do not publish from `development` or `staging`.

## Semantic versioning

Follow Semantic Versioning (MAJOR.MINOR.PATCH):

- **Patch** (`1.2.3` to `1.2.4`): backward-compatible bug fixes and security fixes that do not change the public API or expected behavior incompatibly.
- **Minor** (`1.2.3` to `1.3.0`): backward-compatible features.
- **Major** (`1.2.3` to `2.0.0`): breaking changes.
- **No version bump**: documentation-only or internal changes that do not change the published package, unless a release is intentionally required.

Before selecting a version, inspect the current registry version and all published versions:

~~~bash
npm view create-server-setup version
npm view create-server-setup versions --json
~~~

Never reuse a published package version. The version in `package.json`, the changelog heading, Git tag, and npm release must match exactly.

Update the version using the appropriate command (review the result before committing):

~~~bash
npm version patch --no-git-tag-version
npm version minor --no-git-tag-version
npm version major --no-git-tag-version
~~~

Choose exactly one command. Review `git diff` and update `CHANGELOG.md` in the same release PR. This repository currently has no committed lockfile; do not generate or commit one without first deciding to adopt and maintain it consistently.

## Required pre-release validation

- All GitHub Actions CI jobs pass on the release commit.
- Run `npm test` locally.
- Inspect `npm pack --dry-run` and verify the CLI executable, templates, README, and license are included.
- Install the package into a clean temporary directory and run the documented CLI commands.
- Generate a sample project, install its dependencies, start the server, and verify `GET /api/health`.
- Review dependency and security alerts; resolve critical/high findings or document an approved exception.
- Review the diff for secrets, unexpected files, unsafe filesystem operations, and dependency changes.
- Verify package name, version, repository, license, and npm account ownership.

## Automated production publishing

The `.github/workflows/release.yml` workflow is triggered only by a tag matching `v*`.

It:
1. Checks that the tag version exactly matches `package.json`.
2. Runs the automated tests.
3. Inspects the npm package contents with `npm pack --dry-run`.
4. Waits for the GitHub Environment named `npm-production` before publishing.
5. Publishes with npm provenance using GitHub Actions OIDC; it does not use a long-lived npm token.

The GitHub repository owner must configure the `npm-production` environment with required reviewers and prevent self-review where available. Configure npm Trusted Publishing for this repository, workflow file `.github/workflows/release.yml`, and the `npm-production` environment. Do not add an npm access token to repository secrets.

**Important:** A successful test suite and provenance are necessary release controls, not a guarantee that software is vulnerability-free. The production approval gate and independent review remain required.

## Authenticate and verify

For manual registry checks, authenticate locally:

~~~bash
npm login
npm whoami
~~~

Never paste npm tokens into source code, issues, pull requests, chat, or logs.

After publishing, verify:

~~~bash
npm view create-server-setup version
npm view create-server-setup dist.integrity
npm view create-server-setup dist.attestations --json
~~~

Install the exact published version in a clean temporary directory and repeat the smoke test.

## GitHub release

Create a GitHub Release from the production tag. Include the changelog, migration notes (if any), and user-facing changes. Never state that a release is verified until the npm registry metadata and clean-install smoke test have been checked.


## Automated release PR process

After the one-time setup below, merging a `staging` → `production` promotion PR runs `.github/workflows/prepare-release.yml`. The workflow reads the current npm `latest` version, finds original merged PRs in the configured source range, and requires exactly one of these labels on each original PR:

- `release:patch`
- `release:minor`
- `release:major`
- `release:none`

The highest applicable bump wins (`major` > `minor` > `patch`). Missing or conflicting labels stop preparation. If all included PRs are `release:none`, no release PR is opened. The workflow creates or updates one `automation/release` PR into `production`; review and merge remain manual.

### One-time GitHub setup

1. Create a GitHub App for this repository and install it on `Neel1292/backend-cli`.
2. Grant repository permissions: **Contents: Read and write**, **Pull requests: Read and write**, and **Metadata: Read-only**.
3. Add repository Actions secrets `RELEASE_APP_ID` and `RELEASE_APP_PRIVATE_KEY`.
4. Add repository Actions variable `NPM_RELEASE_BASELINE_SHA`. Set it to the exact Git commit whose source was used to publish the already-published npm version `1.0.2`. Do not guess this SHA. Verify it against the published tarball/source before enabling automation.
5. Apply one release label to every original feature/fix/chore PR before it is included in a staging → production promotion.

### Publishing after release PR merge

After the generated release PR has been reviewed, approved, and merged to `production`, the workflow automatically starts `Publish to npm` using that merged release PR number. The existing `npm-production` environment approval remains required. The workflow rechecks that the release PR is merged to production, the version is not already on npm, tests/audits/package checks pass, and then publishes with npm OIDC provenance. Only after a successful publish does it create the matching Git tag and GitHub Release.

The old tag-push publishing trigger is intentionally removed: a tag must not be created before publication succeeds. Keep this workflow file named `.github/workflows/release.yml` because npm Trusted Publishing is configured against that exact filename and environment.

### Important initial baseline

The repository's production `package.json` currently reports `1.0.1`, while npm's already-published baseline is `1.0.2`. Before enabling the automation, verify the source commit for npm `1.0.2`, set `NPM_RELEASE_BASELINE_SHA` to that commit, and reconcile the production package version through the first generated release PR. Do not publish `1.0.2` again.
