# Release Guide

For maintainers publishing create-server-setup.

## Pre-release checks

1. Confirm changes are merged into the intended release branch.
2. Review git status and git diff.
3. Run npm test.
4. Inspect package contents using npm pack --dry-run.
5. Confirm package name, executable mapping, included files, Node.js engine, README, and license.
6. Update CHANGELOG.md.

## Versioning

Follow Semantic Versioning:
- Patch: backward-compatible bug fixes.
- Minor: backward-compatible features.
- Major: breaking changes.

Check published versions:

~~~bash
npm view create-server-setup version
npm view create-server-setup versions --json
~~~

Never reuse a published package name/version combination. npm does not allow republishing an already published version.

Update the version without automatically creating a Git commit or tag:

~~~bash
npm version patch --no-git-tag-version
~~~

Use minor or major when appropriate. Review all changed files, including any lockfile.

## Authenticate and publish

Authenticate locally:

~~~bash
npm login
npm whoami
~~~

Never paste npm tokens into source code, issues, chat, or logs. Use trusted publishing or a narrowly scoped automation credential if an automated release workflow is added later.

Publish:

~~~bash
npm publish
~~~

## Verify

~~~bash
npm view create-server-setup version
npm view create-server-setup bin --json
npm pack --dry-run
~~~

Smoke-test in a clean temporary directory:

~~~bash
npm create server-setup release-smoke-test
cd release-smoke-test
npm install
npm run dev
~~~

Check GET /api/health locally.

## GitHub release

1. Commit the reviewed version and changelog.
2. Push the release commit.
3. Create a Git tag matching the version (for example v1.0.2).
4. Push the tag.
5. Create a GitHub Release from that tag and describe user-facing changes.

Do not claim a release is verified until registry metadata and the smoke test have been checked.
