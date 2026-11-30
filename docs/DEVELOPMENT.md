# Development Guide

## Prerequisites

- Node.js 18 or later
- npm
- Git

## Clone and test

~~~bash
git clone https://github.com/Neel1292/backend-cli.git
cd backend-cli
npm test
~~~

The project uses Node.js's built-in test runner and currently has no third-party development dependencies declared.

## Run the CLI from source

Run from a suitable temporary/test directory:

~~~bash
node /path/to/backend-cli/bin/cli.js demo-api
~~~

On Windows PowerShell, from the repository root:

~~~powershell
node .\bin\cli.js demo-api
~~~

Then:

~~~powershell
cd demo-api
npm install
npm run dev
~~~

## Change a template

Templates live under templates/. The currently supported template is express.

When changing a template:
1. Keep placeholders consistent with the generator.
2. Update generated README and package metadata when required.
3. Add or update generator tests.
4. Verify generated files and scripts.
5. Update the root README when user-facing behavior changes.

The generator currently replaces {{PROJECT_NAME}} and {{PORT}} in template file contents.

## Change CLI options

Argument parsing and validation live in src/utils/validation.js. Orchestration lives in src/commands/create.js. Update tests for valid, invalid, and missing option values. Update CLI help in bin/cli.js and root README.

## Quality checklist

- [ ] npm test passes.
- [ ] New behavior has automated tests.
- [ ] Existing destination files are not overwritten.
- [ ] Node.js 18+ compatibility is considered.
- [ ] Windows, macOS, and Linux compatibility is considered.
- [ ] Documentation and CLI help are updated.
- [ ] No secrets, local environment files, or generated test projects are committed.
