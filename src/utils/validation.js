'use strict';

function parseArgs(args) {
  const options = { projectName: null, template: 'express', port: '5000' };
  const positional = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--template' || arg === '--port') {
      const value = args[i + 1];
      if (!value || value.startsWith('--')) throw new Error(`Option ${arg} requires a value.`);
      if (arg === '--template') options.template = value;
      else options.port = value;
      i += 1;
    } else if (arg.startsWith('--')) {
      throw new Error(`Unknown option "${arg}". Use --help to see available options.`);
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option "${arg}". Use --help to see available options.`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length > 1) throw new Error('Please provide only one project name.');
  options.projectName = positional[0] || null;
  return options;
}

function validateProjectName(name) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name) || name === '.' || name === '..') {
    throw new Error('Invalid project name. Use letters, numbers, dots, underscores, or hyphens; do not include a path.');
  }
}

function validatePort(value) {
  if (!/^\d+$/.test(String(value))) throw new Error('Invalid port. Please provide an integer between 1 and 65535.');
  const port = Number(value);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid port. Please provide an integer between 1 and 65535.');
  }
  return port;
}

module.exports = { parseArgs, validateProjectName, validatePort };
