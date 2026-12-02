'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { generateProject } = require('../src/generators/project');

test('generated Express project installs, starts, and serves its health endpoint', async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'server-setup-smoke-'));
  const destination = path.join(tempRoot, 'smoke-api');
  let server;

  // Keep process shutdown and directory removal in one ordered cleanup hook.
  // Windows cannot remove a working directory while its Node process is alive.
  t.after(async () => {
    const cleanupErrors = [];

    if (server && server.exitCode === null && server.signalCode === null) {
      server.kill();
      try {
        await waitForExit(server, 5_000);
      } catch (error) {
        cleanupErrors.push(error);
      }
    }

    try {
      await fs.rm(tempRoot, {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 200
      });
    } catch (error) {
      cleanupErrors.push(error);
    }

    if (cleanupErrors.length > 0) {
      throw new AggregateError(cleanupErrors, 'Generated project cleanup failed.');
    }
  });

  const port = await getAvailablePort();
  await generateProject({ destination, projectName: 'smoke-api', port });

  const generatedPackage = JSON.parse(await fs.readFile(path.join(destination, 'package.json'), 'utf8'));
  const testDependencies = require('../package.json').devDependencies || {};

  // The root test dependencies warm npm's cache for the generated runtime
  // dependencies. Keep this integration install offline so every OS/Node
  // matrix job tests the generated package without relying on a second
  // external registry request.
  for (const [name, version] of Object.entries(generatedPackage.dependencies || {})) {
    assert.equal(
      testDependencies[name],
      version,
      `Add ${name}@${version} to the root devDependencies to keep the smoke-test cache aligned.`
    );
  }

  const npmCli = process.env.npm_execpath;
  const installCommand = npmCli ? process.execPath : (process.platform === 'win32' ? 'npm.cmd' : 'npm');
  const installArgs = npmCli
    ? [npmCli, 'install', '--offline', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund']
    : ['install', '--offline', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'];
  const install = spawn(installCommand, installArgs, {
    cwd: destination,
    stdio: 'pipe',
    windowsHide: true
  });

  let installOutput = '';
  install.stdout.on('data', (chunk) => { installOutput += chunk.toString(); });
  install.stderr.on('data', (chunk) => { installOutput += chunk.toString(); });

  const installExitCode = await waitForExit(install, 30_000, () => installOutput);
  assert.equal(installExitCode, 0, `Generated project dependency installation failed:\n${installOutput}`);

  server = spawn(process.execPath, ['src/server.js'], {
    cwd: destination,
    env: { ...process.env, PORT: String(port), NODE_ENV: 'test' },
    stdio: 'pipe',
    windowsHide: true
  });

  let serverOutput = '';
  server.stdout.on('data', (chunk) => { serverOutput += chunk.toString(); });
  server.stderr.on('data', (chunk) => { serverOutput += chunk.toString(); });

  let response;
  let lastError;
  const deadline = Date.now() + 15_000;

  while (Date.now() < deadline) {
    if (server.exitCode !== null) break;
    try {
      response = await fetch(`http://127.0.0.1:${port}/api/health`);
      break;
    } catch (error) {
      lastError = error;
      await delay(200);
    }
  }

  assert.ok(response, `Generated server did not become ready. ${lastError || ''}\n${serverOutput}`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    success: true,
    message: 'API is healthy'
  });
});

async function getAvailablePort() {
  const net = require('node:net');
  const server = net.createServer();

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

function waitForExit(child, timeoutMs, getTimeoutOutput = () => '') {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve(child.exitCode);
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      const output = getTimeoutOutput();
      reject(new Error(
        `Process timed out after ${timeoutMs}ms${output ? `:\\n${output}` : ''}`
      ));
    }, timeoutMs);

    child.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      resolve(code);
    });
  });
}
