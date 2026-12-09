'use strict';

const WINDOWS_RESERVED_PROJECT_NAME = /^(?:CON|PRN|AUX|NUL|CONIN\\$|CONOUT\\$|COM[1-9¹²³]|LPT[1-9¹²³])(?:\\..*)?$/i;

function parseArgs(args, env = process.env) {
  const options = {
    projectName: null,
    template: 'express',
    port: env.npm_config_port || '5000',
    dbType: env.npm_config_db_type || null,
    database: env.npm_config_db || null,
    orm: env.npm_config_orm || null
  };
  const positional = [];
  const flags = new Map([
    ['--template', 'template'],
    ['--port', 'port'],
    ['--db-type', 'dbType'],
    ['--db', 'database'],
    ['--orm', 'orm']
  ]);

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (flags.has(arg)) {
      const value = args[i + 1];
      if (!value || value.startsWith('--')) throw new Error(`Option ${arg} requires a value.`);
      const key = flags.get(arg);
      options[key] = value.toLowerCase();
      i += 1;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option "${arg}". Use --help to see available options.`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length > 1) throw new Error('Please provide only one project folder.');
  options.projectName = positional[0] || null;
  if (options.dbType && !['sql', 'nosql'].includes(options.dbType)) {
    throw new Error('Invalid --db-type. Choose sql or nosql.');
  }
  if (options.database) {
    const inferredType = ['mongodb'].includes(options.database) ? 'nosql'
      : ['postgresql', 'mysql'].includes(options.database) ? 'sql' : null;
    if (!inferredType) throw new Error('Invalid --db. Choose postgresql, mysql, or mongodb.');
    if (options.dbType && options.dbType !== inferredType) {
      throw new Error(`Database "${options.database}" is incompatible with --db-type ${options.dbType}.`);
    }
    options.dbType = inferredType;
  }
  if (options.orm && !['prisma', 'drizzle', 'sequelize', 'typeorm', 'native', 'mongoose'].includes(options.orm)) {
    throw new Error('Invalid --orm. Choose prisma, drizzle, sequelize, typeorm, native, or mongoose.');
  }
  return options;
}

function validateProjectName(name) {
  if (name === '.') return;
  const hasPortableName = typeof name === 'string'
    && /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)
    && !name.endsWith('.')
    && !WINDOWS_RESERVED_PROJECT_NAME.test(name);
  if (!hasPortableName) {
    throw new Error('Invalid folder name. Use letters, numbers, dots, underscores, or hyphens; avoid Windows reserved names and trailing dots.');
  }
}

function validatePort(value) {
  if (!/^\\d+$/.test(String(value))) throw new Error('Invalid port. Please provide an integer between 1 and 65535.');
  const port = Number(value);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid port. Please provide an integer between 1 and 65535.');
  }
  return port;
}

module.exports = { parseArgs, validateProjectName, validatePort };
