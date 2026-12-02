'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { generateProject } = require('../src/generators/project');

test('generated Express project starts and serves its health endpoint', async (t) => {
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'server-setup-smoke-'));
  const destination = path.join(tempRoot, 'smoke-api');
  let server;

  t.after(async () => {
    if (server && server.exitCode === null && server.signalCode === null) {
      server.kill();
      await waitForExit(server, 5_000).catch(() => {});
    }

    await fs.rm(tempRoot, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 200
    });
  });

  const port = await getAvailablePort();
  await generateProject({ destination, projectName: 'smoke-api', port });

  const generatedPackage = JSON.parse(
    await fs.readFile(path.join(destination, 'package.json'), 'utf8')
  );
  const testDependencies = require('../package.json').devDependencies || {};

  // Install runtime dependencies once in the root test environment. Verify
  // that the generated template requests matching versions, then expose the
  // root node_modules directory to the generated server through NODE_PATH.
  for (const [name, version] of Object.entries(generatedPackage.dependencies || {})) {
    assert.equal(
      testDependencies[name],
      version,
      `Add ${name}@${version} to root devDependencies so the smoke test uses the generated dependency range.`
    );
  }

  server = spawn(process.execPath, ['src/server.js'], {
    cwd: destination,
    env: {
      ...process.env,
      NODE_PATH: path.resolve(__dirname, '../node_modules'),
      PORT: String(port),
      NODE_ENV: 'test'
    },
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

function waitForExit(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return Promise.resolve(child.exitCode);
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Process timed out after ${timeoutMs}ms`));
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
