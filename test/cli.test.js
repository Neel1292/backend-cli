'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const cliPath = path.resolve(__dirname, '../bin/cli.js');

async function createTempDirectory(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'create-server-setup-cli-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return directory;
}

function runCli(args, cwd, env = {}) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd,
    encoding: 'utf8',
    timeout: 10_000,
    windowsHide: true,
    env: { ...process.env, ...env }
  });
}

test('prints help when --help is provided', async (t) => {
  const cwd = await createTempDirectory(t);
  const result = runCli(['--help'], cwd);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /create-server-setup/);
  assert.match(result.stdout, /Usage:/);
  assert.match(result.stdout, /--port <number>/);
  assert.match(result.stdout, /npm create server-setup \. --port 8080/);
});

test('prints help when no arguments are provided', async (t) => {
  const cwd = await createTempDirectory(t);
  const result = runCli([], cwd);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Usage:/);
});

test('prints the package version when --version is provided', async (t) => {
  const cwd = await createTempDirectory(t);
  const packageJson = require('../package.json');
  const result = runCli(['--version'], cwd);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), packageJson.version);
});

test('generates a project with the default port', async (t) => {
  const cwd = await createTempDirectory(t);
  const result = runCli(['default-api'], cwd);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Success! Backend project "default-api" is ready/);

  const envFile = await fs.readFile(path.join(cwd, 'default-api', '.env'), 'utf8');
  assert.match(envFile, /PORT=5000/);
});

test('generates a project with a custom port', async (t) => {
  const cwd = await createTempDirectory(t);
  const result = runCli(['custom-api', '--port', '8088'], cwd);

  assert.equal(result.status, 0, result.stderr);
  const envFile = await fs.readFile(path.join(cwd, 'custom-api', '.env'), 'utf8');
  assert.match(envFile, /PORT=8088/);
});

test('uses npm_config_port when npm consumes --port before invoking the initializer', async (t) => {
  const cwd = await createTempDirectory(t);
  const result = runCli(['npm-flag-api'], cwd, { npm_config_port: '8080' });

  assert.equal(result.status, 0, result.stderr);
  const envFile = await fs.readFile(path.join(cwd, 'npm-flag-api', '.env'), 'utf8');
  assert.match(envFile, /PORT=8080/);
});

test('rejects an existing non-empty directory without modifying its contents', async (t) => {
  const cwd = await createTempDirectory(t);
  const destination = path.join(cwd, 'occupied');
  await fs.mkdir(destination);
  await fs.writeFile(path.join(destination, 'keep.txt'), 'do not change');

  const result = runCli(['occupied'], cwd);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /already contains files or folders/);
  assert.equal(await fs.readFile(path.join(destination, 'keep.txt'), 'utf8'), 'do not change');
  assert.deepEqual(await fs.readdir(destination), ['keep.txt']);
});

test('does not proceed with an existing empty directory in a non-interactive terminal', async (t) => {
  const cwd = await createTempDirectory(t);
  const destination = path.join(cwd, 'empty-api');
  await fs.mkdir(destination);

  const result = runCli(['empty-api'], cwd);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /destination directory exists and is empty/);
  assert.deepEqual(await fs.readdir(destination), []);
});

test('rejects a destination path that is an existing file', async (t) => {
  const cwd = await createTempDirectory(t);
  await fs.writeFile(path.join(cwd, 'not-a-folder'), 'keep');

  const result = runCli(['not-a-folder'], cwd);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /not a directory/);
  assert.equal(await fs.readFile(path.join(cwd, 'not-a-folder'), 'utf8'), 'keep');
});

test('rejects invalid ports and unsupported templates', async (t) => {
  const cwd = await createTempDirectory(t);

  const invalidPort = runCli(['bad-port-api', '--port', '70000'], cwd);
  assert.equal(invalidPort.status, 1);
  assert.match(invalidPort.stderr, /Invalid port/);
  await assert.rejects(fs.access(path.join(cwd, 'bad-port-api')));

  const unsupportedTemplate = runCli(['unsupported-api', '--template', 'fastify'], cwd);
  assert.equal(unsupportedTemplate.status, 1);
  assert.match(unsupportedTemplate.stderr, /Unknown template/);
  await assert.rejects(fs.access(path.join(cwd, 'unsupported-api')));
});

test('rejects multiple project folder arguments', async (t) => {
  const cwd = await createTempDirectory(t);
  const result = runCli(['first-api', 'second-api'], cwd);

  assert.equal(result.status, 1);
  assert.match(result.stderr, /only one project folder/);
  await assert.rejects(fs.access(path.join(cwd, 'first-api')));
});
