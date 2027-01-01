#!/usr/bin/env node
'use strict';

const packageJson = require('../package.json');
const { createProject } = require('../src/commands/create');

function showHelp() {
  console.log(`
create-server-setup v${packageJson.version}

Create a modular Express.js backend using npm create.

Usage:
  npm create server-setup <folder-name> [options]
  npm create server-setup . [options]

Options:
  --template <name>  Project template (default: express)
  --port <number>    Server port (default: 5000)
  --db-type <type>   Database category: sql or nosql
  --db <name>        Database: postgresql, mysql, or mongodb
  --orm <name>       Adapter: prisma, drizzle, sequelize, typeorm, native, mongoose
  --help, -h         Show this help
  --version, -v      Show CLI version

Examples:
  npm create server-setup my-api --port 8080
  npm create server-setup . --port 8080
  npm create server-setup my-api --db-type sql --db postgresql --orm prisma
  npm create server-setup my-api --db mongodb --orm mongoose

Without database flags, an interactive terminal asks whether to configure a database.
Non-interactive use skips database setup by default.
The CLI does not install dependencies or start the server.
`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--help') || args.includes('-h') || args.length === 0) return showHelp();
  if (args.includes('--version') || args.includes('-v')) return console.log(packageJson.version);
  await createProject(args);
}

main().catch((error) => {
  console.error(`\nError: ${error.message}`);
  process.exitCode = 1;
});
