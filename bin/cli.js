#!/usr/bin/env node
'use strict';

const packageJson = require('../package.json');
const { createProject } = require('../src/commands/create');

function showHelp() {
  console.log(`
create-server-setup v${packageJson.version}

Create a modular Express.js backend using npm create.

Usage:
  npm create server-setup <folder-name>
  npm create server-setup .

Options:
  --template <name>  Project template (default: express)
  --port <number>    Server port (default: 5000)
  --help, -h         Show this help
  --version, -v      Show CLI version

Examples:
  npm create server-setup my-api
  npm create server-setup .
  npm create server-setup my-api --port 8080
  npm create server-setup . --port 8080

After generation:
  cd <folder-name>
  npm install
  npm run dev

The CLI does not install dependencies or start the server.
The CLI also supports npm_config_port, npm_config_db_type, npm_config_db, and npm_config_orm when npm consumes options.\nWithout database flags, an interactive terminal asks whether to configure a database; non-interactive use skips database setup by default.
`);
}

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h') || args.length === 0) {
    showHelp();
    return;
  }

  if (args.includes('--version') || args.includes('-v')) {
    console.log(packageJson.version);
    return;
  }

  await createProject(args);
}

main().catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exitCode = 1;
});
