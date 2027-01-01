'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');
const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const { generateProject } = require('../generators/project');
const { parseArgs, validateProjectName, validatePort } = require('../utils/validation');
const { resolveDatabase } = require('../utils/database');

async function ask(question, choices, defaultValue) {
  const rl = readline.createInterface({ input: stdin, output: stdout });
  try {
    stdout.write(`\n${question}\n`);
    choices.forEach((choice, index) => stdout.write(`  ${index + 1}. ${choice.label}\n`));
    const answer = (await rl.question('Choose an option (number): ')).trim();
    const selected = answer === '' && defaultValue !== undefined
      ? choices.find(choice => choice.value === defaultValue)
      : choices[Number(answer) - 1];
    if (!selected) throw new Error('Invalid selection. Run the command again and choose a listed option.');
    return selected.value;
  } finally {
    rl.close();
  }
}

async function configureDatabase(options) {
  const canPrompt = Boolean(stdin.isTTY && stdout.isTTY);
  const hasDatabaseFlags = Boolean(options.dbType || options.database || options.orm);
  if (!hasDatabaseFlags) {
    if (!canPrompt) return null;
    const intent = await ask('Would you like to configure a database now?', [
      { label: 'Yes', value: 'yes' },
      { label: 'No', value: 'no' },
      { label: 'Not now', value: 'later' }
    ]);
    if (intent !== 'yes') {
      console.log('Skipping database setup. A standard Express project will be generated.');
      return null;
    }
    options.dbType = await ask('Choose a database type:', [
      { label: 'SQL', value: 'sql' },
      { label: 'NoSQL (default)', value: 'nosql' },
      { label: 'Not now', value: 'later' }
    ], 'nosql');
    if (options.dbType === 'later') return null;
  }

  if (!options.dbType) {
    if (!canPrompt) throw new Error('Database options are incomplete. Provide --db-type sql|nosql or --db postgresql|mysql|mongodb.');
    options.dbType = await ask('Choose a database type:', [
      { label: 'SQL', value: 'sql' },
      { label: 'NoSQL (default)', value: 'nosql' },
      { label: 'Not now', value: 'later' }
    ], 'nosql');
    if (options.dbType === 'later') return null;
  }

  if (!options.database) {
    if (!canPrompt) throw new Error('Database options are incomplete. Provide --db and --orm for non-interactive use.');
    options.database = await ask('Choose a database:', options.dbType === 'sql'
      ? [{ label: 'PostgreSQL', value: 'postgresql' }, { label: 'MySQL', value: 'mysql' }]
      : [{ label: 'MongoDB', value: 'mongodb' }]);
  }

  if (!options.orm) {
    if (!canPrompt) throw new Error('Database options are incomplete. Provide --orm for non-interactive use.');
    const choices = options.database === 'mongodb'
      ? [{ label: 'Mongoose (ODM)', value: 'mongoose' }, { label: 'Native MongoDB driver', value: 'native' }]
      : [
          { label: 'Prisma ORM', value: 'prisma' },
          { label: 'Drizzle ORM', value: 'drizzle' },
          { label: 'Sequelize ORM', value: 'sequelize' },
          { label: 'TypeORM', value: 'typeorm' },
          { label: 'Native database driver', value: 'native' }
        ];
    options.orm = await ask('Choose your ORM / ODM / driver:', choices);
  }

  return resolveDatabase(options);
}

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

function getCurrentDirectoryProjectName(destination) {
  const folderName = path.basename(destination);
  // Trim boundary punctuation with linear-time character checks rather than
  // a backtracking regular expression on untrusted directory names.
  const normalized = folderName.toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
  let start = 0;
  let end = normalized.length;
  const isBoundary = (char) => char === '.' || char === '_' || char === '-';
  while (start < end && isBoundary(normalized[start])) start += 1;
  while (end > start && isBoundary(normalized[end - 1])) end -= 1;
  const safeName = normalized.slice(start, end);
  return safeName || 'backend-app';
}

async function createProject(args) {
  const options = parseArgs(args);
  if (!options.projectName) {
    throw new Error('Please provide a folder name or "." for the current directory. Use --help for examples.');
  }

  validateProjectName(options.projectName);
  const port = validatePort(options.port);
  if (options.template !== 'express') {
    throw new Error(`Unknown template "${options.template}". Available template: express.`);
  }

  const database = await configureDatabase(options);
  const destination = path.resolve(process.cwd(), options.projectName);
  const projectName = options.projectName === '.' ? getCurrentDirectoryProjectName(destination) : path.basename(options.projectName);
  let directoryExists = false;

  try {
    const stats = await fs.stat(destination);
    if (!stats.isDirectory()) throw new Error('The destination path already exists and is not a directory. Choose a different folder.');
    directoryExists = true;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  if (directoryExists) {
    const entries = await fs.readdir(destination);
    if (entries.length > 0) {
      throw new Error('The destination directory already contains files or folders.\nPlease choose a different folder or an empty directory.\nNo files were modified.');
    }
    const confirmed = await confirmEmptyDirectory(options.projectName);
    if (!confirmed) {
      console.log('Cancelled. No files were modified.');
      return;
    }
  }

  await generateProject({ destination, projectName, port, database });
  console.log(`\nSuccess! Backend project "${projectName}" is ready.\n`);
  if (options.projectName !== '.') console.log(`  cd ${options.projectName}`);
  console.log('  npm install\n  npm run dev\n');
  console.log('The CLI did not install dependencies or start the server.');
}

module.exports = { createProject, configureDatabase, getCurrentDirectoryProjectName };
