'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { generateProject } = require('../src/generators/project');

test('generates the Express project with the selected name and port', async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'create-backend-'));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));

  const destination = path.join(tempRoot, 'sample-api');
  await generateProject({ destination, projectName: 'sample-api', port: 8081 });

  const packageJson = JSON.parse(await fs.readFile(path.join(destination, 'package.json'), 'utf8'));
  const envFile = await fs.readFile(path.join(destination, '.env'), 'utf8');
  const healthRoute = await fs.readFile(path.join(destination, 'src/routes/health.routes.js'), 'utf8');

  assert.equal(packageJson.name, 'sample-api');
  assert.match(envFile, /PORT=8081/);
  assert.match(healthRoute, /health/);
  assert.equal((await fs.stat(path.join(destination, 'src/services'))).isDirectory(), true);
  assert.equal((await fs.stat(path.join(destination, 'src/utils'))).isDirectory(), true);
});

test('does not overwrite an existing file during generation', async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'create-backend-'));
  t.after(() => fs.rm(tempRoot, { recursive: true, force: true }));

  const destination = path.join(tempRoot, 'existing');
  await fs.mkdir(destination);
  await fs.writeFile(path.join(destination, 'package.json'), 'keep-me');

  await assert.rejects(
    generateProject({ destination, projectName: 'existing', port: 5000 }),
    /Project generation failed/
  );
  assert.equal(await fs.readFile(path.join(destination, 'package.json'), 'utf8'), 'keep-me');
});
