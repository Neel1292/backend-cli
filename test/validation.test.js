'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseArgs, validateProjectName, validatePort } = require('../src/utils/validation');

test('parses a named destination and custom port', () => {
  assert.deepEqual(parseArgs(['my-api', '--port', '8080']), {
    projectName: 'my-api',
    template: 'express',
    port: '8080'
  });
});

test('uses npm_config_port when npm consumes the --port flag', () => {
  assert.equal(parseArgs(['my-api'], { npm_config_port: '8080' }).port, '8080');
});

test('explicit --port argument takes precedence over npm_config_port', () => {
  assert.equal(parseArgs(['my-api', '--port', '9090'], { npm_config_port: '8080' }).port, '9090');
});

test('accepts current directory destination', () => {
  assert.doesNotThrow(() => validateProjectName('.'));
  assert.equal(parseArgs(['.']).projectName, '.');
});

test('accepts portable folder names', () => {
  for (const name of ['my-api', 'api.v1', 'backend_app', 'com10', 'lpt0']) {
    assert.doesNotThrow(() => validateProjectName(name));
  }
});

test('rejects Windows reserved device names on every platform', () => {
  for (const name of [
    'CON',
    'con',
    'PRN',
    'AUX',
    'NUL',
    'CONIN$',
    'CONOUT$',
    'COM1',
    'COM9.txt',
    'COM¹',
    'LPT1',
    'LPT9.log',
    'LPT³'
  ]) {
    assert.throws(() => validateProjectName(name), /Invalid folder name/);
  }
});

test('rejects folder names ending in a dot for Windows compatibility', () => {
  for (const name of ['api.', 'backend..']) {
    assert.throws(() => validateProjectName(name), /Invalid folder name/);
  }
});

test('uses the default port when none is supplied', () => {
  assert.equal(validatePort(parseArgs(['my-api']).port), 5000);
});

test('accepts valid ports and rejects invalid ports', () => {
  assert.equal(validatePort('1'), 1);
  assert.equal(validatePort('65535'), 65535);
  for (const port of ['0', '65536', '-1', '80.5', 'abc', '']) {
    assert.throws(() => validatePort(port), /Invalid port/);
  }
});

test('rejects missing option values and unknown options', () => {
  assert.throws(() => parseArgs(['my-api', '--port']), /requires a value/);
  assert.throws(() => parseArgs(['my-api', '--unknown']), /Unknown option/);
});

test('rejects path traversal and multiple destination arguments', () => {
  assert.throws(() => validateProjectName('../outside'), /Invalid folder name/);
  assert.throws(() => parseArgs(['one', 'two']), /only one project folder/);
});

test('current-directory name sanitization handles long boundary punctuation safely', () => {
  const path = require('node:path');
  const { getCurrentDirectoryProjectName } = require('../src/commands/create');
  assert.equal(getCurrentDirectoryProjectName(path.join('base', '--hello_world--')), 'hello_world');
  assert.equal(getCurrentDirectoryProjectName(path.join('base', '.-__')), 'backend-app');
  const veryLong = '-'.repeat(30_000) + 'app' + '-'.repeat(30_000);
  assert.equal(getCurrentDirectoryProjectName(path.join('base', veryLong)), 'app');
});
