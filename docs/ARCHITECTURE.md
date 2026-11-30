# Architecture

This document describes the current create-server-setup CLI implementation.

## High-level flow

~~~text
npm create server-setup
          |
          v
      bin/cli.js
          |
          v
src/commands/create.js
  | argument validation
  | destination checks
  v
src/generators/project.js
          |
          v
templates/express/
          |
          v
Generated Express project
~~~

## Repository layout

~~~text
bin/cli.js
src/
  commands/create.js
  generators/project.js
  utils/validation.js
templates/express/
test/
  generator.test.js
  validation.test.js
~~~

## CLI entry point

bin/cli.js is declared in package.json's bin mapping. It handles help and version output, invokes the creation command, and reports failures with a non-zero exit code.

## Validation

src/utils/validation.js parses the destination, template, and port. It validates the folder-name format and restricts ports to integer values from 1 through 65535. The only currently supported template is express.

## Creation workflow

src/commands/create.js:
1. Parses and validates arguments.
2. Resolves the destination path.
3. Rejects a path that exists as a non-directory.
4. Rejects a non-empty destination directory.
5. Requests interactive confirmation for an existing empty directory.
6. Calls the generator and prints next steps.

The CLI does not install dependencies or start the generated app.

## Generator

src/generators/project.js recursively reads the Express template, replaces {{PROJECT_NAME}} and {{PORT}}, and writes rendered files. It uses exclusive-create behavior (wx) so existing files are not overwritten.

## Generated application

The Express starter separates configuration, routes, controllers, middleware, services, and utilities. It exposes GET /api/health and includes development and production scripts.

## Tests

The repository uses Node.js's built-in test runner. Existing tests cover argument parsing, validation, project generation, and protection against overwriting an existing file.

Run npm test.

## Design principles

- Keep the CLI small and cross-platform.
- Prefer built-in Node.js APIs when practical.
- Keep templates separate from generator logic.
- Validate input before writing files.
- Never silently overwrite user data.
- Cover user-visible behavior with automated tests.
