#!/usr/bin/env node
'use strict';

const packageJson = require('../package.json');
const { createProject } = require('../src/commands/create');

async function main() {
  const args = process.argv.slice(2);

  if (args.includes('--help') || args.includes('-h')) {
    console.log(`
create-my-backend v${packageJson.version}

Create a modular Express.js backend.

Usage:
  npx create-my-backend <project-name> [options]

Options:
  --template <name>  Project template (default: express)
  --port <number>    Server port (default: 5000)
  --help, -h         Show this help
  --version, -v      Show CLI version

After generation:
  cd <project-name>
  npm install
  npm run dev

The CLI does not install dependencies or start the server.
`);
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
