'use strict';

const WINDOWS_RESERVED_PROJECT_NAME = /^(?:CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|COM[1-9¹²³]|LPT[1-9¹²³])(?:\..*)?$/i;

function parseArgs(args, env = process.env) {
  // npm consumes unknown CLI config flags such as --port before invoking
  // an `npm create` initializer, then exposes them as npm_config_* variables.
  // Keep explicit initializer arguments authoritative when the `--` form is used.
  const options = {
    projectName: null,
    template: 'express',
    port: env.npm_config_port || '5000'
  };
  const positional = [];

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];

    if (arg === '--template' || arg === '--port') {
      const value = args[i + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`Option ${arg} requires a value.`);
      }

      if (arg === '--template') options.template = value;
      else options.port = value;
      i += 1;
    } else if (arg.startsWith('--') || arg.startsWith('-')) {
      throw new Error(`Unknown option "${arg}". Use --help to see available options.`);
    } else {
      positional.push(arg);
    }
  }

  if (positional.length > 1) {
    throw new Error('Please provide only one project folder.');
  }

  options.projectName = positional[0] || null;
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
  if (!/^\d+$/.test(String(value))) {
    throw new Error('Invalid port. Please provide an integer between 1 and 65535.');
  }

  const port = Number(value);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid port. Please provide an integer between 1 and 65535.');
  }

  return port;
}

module.exports = { parseArgs, validateProjectName, validatePort };
