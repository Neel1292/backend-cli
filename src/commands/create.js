'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');
const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const { generateProject } = require('../generators/project');
const { parseArgs, validateProjectName, validatePort } = require('../utils/validation');

async function confirmEmptyDirectory(directory) {
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error('The destination directory exists and is empty. Run this command in an interactive terminal to confirm using it.');
  }

  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    const answer = await rl.question(`The directory "${directory}" already exists and is empty. Use it? (y/N): `);
    return ['y', 'yes'].includes(answer.trim().toLowerCase());
  } finally {
    rl.close();
  }
}

async function createProject(args) {
  const options = parseArgs(args);
  if (!options.projectName) {
    throw new Error('Please provide a project name. Example: npx create-my-backend my-api');
  }

  validateProjectName(options.projectName);
  const port = validatePort(options.port);
  if (options.template !== 'express') {
    throw new Error(`Unknown template "${options.template}". Available template: express.`);
  }

  const destination = path.resolve(process.cwd(), options.projectName);
  let directoryExists = false;

  try {
    const stats = await fs.stat(destination);
    if (!stats.isDirectory()) {
      throw new Error('The destination path already exists and is not a directory. Choose a different project name.');
    }
    directoryExists = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  if (directoryExists) {
    const entries = await fs.readdir(destination);
    if (entries.length > 0) {
      throw new Error('The destination directory already contains files or folders.\nPlease choose a different project name or directory.\nNo files were modified.');
    }
    const confirmed = await confirmEmptyDirectory(options.projectName);
    if (!confirmed) {
      console.log('Cancelled. No files were modified.');
      return;
    }
  }

  await generateProject({ destination, projectName: path.basename(options.projectName), port });
  console.log(`\nSuccess! Project "${options.projectName}" is ready.\n`);
  console.log(`  cd ${options.projectName}\n  npm install\n  npm run dev\n`);
  console.log('The CLI did not install dependencies or start the server.');
}

module.exports = { createProject };
