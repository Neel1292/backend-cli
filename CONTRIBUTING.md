# Contributing

Thank you for helping improve create-server-setup. Bug reports, feature suggestions, tests, documentation, and code contributions are welcome. By participating, you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Before starting

1. Search existing issues and pull requests.
2. For substantial changes, open an issue to discuss the proposed approach first.
3. Keep changes focused and avoid unrelated refactoring.
4. Never commit credentials, access tokens, private keys, or real environment files.

## Development setup

Requirements: Node.js 18+, npm, and Git.

~~~bash
git clone https://github.com/<your-github-username>/backend-cli.git
cd backend-cli
git remote add upstream https://github.com/Neel1292/backend-cli.git
git checkout -b feat/short-description
~~~

Run tests:

~~~bash
npm test
~~~

Run the CLI locally from a safe test directory:

~~~bash
node /path/to/backend-cli/bin/cli.js sample-api
~~~

## Project conventions

- Preserve Node.js 18+ compatibility unless discussed first.
- Keep the CLI cross-platform; use Node.js path and filesystem APIs.
- Prefer built-in Node.js modules when practical.
- Validate inputs and provide clear error messages.
- Never silently overwrite or delete user files.
- Keep templates separate from generator logic.
- Add or update tests for behavior changes.
- Update documentation when user-facing behavior changes.
- Do not include unrelated changes.

## Pull request process

1. Create a focused branch from the current development branch.
2. Implement the change and add regression tests.
3. Run npm test and verify it passes.
4. Review git diff for accidental files or secrets.
5. Update README, CLI help, or other documentation as needed.
6. Use a clear commit message, such as feat: add template or fix: validate port option.
7. Push your branch to your fork.
8. Open a pull request against the upstream development branch unless maintainers specify otherwise.
9. Complete the pull request template and respond to review feedback.

## Bug reports

Use the bug report template. Include operating system, Node.js and npm versions, exact command, expected and actual behavior, complete error output, and reproduction steps. Remove usernames, private paths, and sensitive data from logs.

## Feature requests

Use the feature request template. Explain the problem, user benefit, expected behavior, and alternatives considered.

## Security issues

Do not report vulnerabilities in public issues. Follow [SECURITY.md](SECURITY.md).
