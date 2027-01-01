'use strict';

// Real-database smoke test. Run from repository root against ephemeral test databases.
// npm install and database access happen only in the generated disposable directory.
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { generateProject } = require('../src/generators/project');
const { resolveDatabase } = require('../src/utils/database');

const databaseName = process.argv[2];
const orm = process.argv[3];
const allowed = ['postgresql', 'mysql', 'mongodb'];
if (!allowed.includes(databaseName) || !orm) {
  console.error('Usage: node scripts/verify-generated-database.js <postgresql|mysql|mongodb> <orm>');
  process.exit(2);
}
const selection = resolveDatabase({
  dbType: databaseName === 'mongodb' ? 'nosql' : 'sql',
  database: databaseName,
  orm
});

function run(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let output = '';
    child.stdout.on('data', chunk => { output += chunk; });
    child.stderr.on('data', chunk => { output += chunk; });
    const timer = setTimeout(() => child.kill(), 180_000);
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('exit', code => {
      clearTimeout(timer);
      if (code !== 0) reject(new Error(command + ' failed (' + code + '):\n' + output.slice(-4000)));
      else resolve(output);
    });
  });
}

async function availablePort() {
  const s = net.createServer();
  await new Promise((resolve, reject) => { s.once('error', reject); s.listen(0, '127.0.0.1', resolve); });
  const port = s.address().port;
  await new Promise((resolve, reject) => s.close(error => error ? reject(error) : resolve()));
  return port;
}

async function startServer(directory, env, port, expectHealthy) {
  let output = '';
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: directory,
    env: { ...env, PORT: String(port), NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true
  });
  child.stdout.on('data', x => { output += x; });
  child.stderr.on('data', x => { output += x; });
  const closed = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve({ code, signal }));
  });

  try {
    if (!expectHealthy) {
      const result = await Promise.race([
        closed,
        delay(10_000).then(() => { throw new Error('Server unexpectedly stayed alive with invalid database settings'); })
      ]);
      if (result.code === 0) throw new Error('Expected nonzero exit on database failure:\n' + output);
      try {
        const response = await fetch('http://127.0.0.1:' + port + '/api/health');
        throw new Error('Server listened after database failure (HTTP ' + response.status + ')');
      } catch (error) {
        if (!/fetch failed|ECONNREFUSED/.test(String(error.message) + ' ' + String(error.cause))) throw error;
      }
      return;
    }

    let response;
    const deadline = Date.now() + 20_000;
    while (Date.now() < deadline && child.exitCode === null) {
      try {
        response = await fetch('http://127.0.0.1:' + port + '/api/health');
        if (response.ok) break;
      } catch {}
      await delay(200);
    }
    if (!response || !response.ok) throw new Error('Health endpoint unavailable:\n' + output);
    const body = await response.json();
    if (!body.success) throw new Error('Unhealthy response: ' + JSON.stringify(body));

    child.kill('SIGTERM');
    const result = await Promise.race([
      closed,
      delay(10_000).then(() => { throw new Error('Server did not exit after SIGTERM'); })
    ]);
    if (result.code !== 0) throw new Error('Shutdown failed (' + JSON.stringify(result) + '):\n' + output);
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  }
}

async function main() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'server-setup-integration-'));
  const directory = path.join(root, 'generated-api');
  try {
    const port = await availablePort();
    await generateProject({ destination: directory, projectName: 'generated-api', port, database: selection });

    const npmCli = process.env.npm_execpath;
    const command = npmCli ? process.execPath : (process.platform === 'win32' ? 'npm.cmd' : 'npm');
    const npmArgs = args => npmCli ? [npmCli, ...args] : args;
    await run(command, npmArgs(['install', '--no-audit', '--no-fund']), { cwd: directory, env: process.env });
    if (orm === 'prisma') await run(command, npmArgs(['run', 'db:generate']), { cwd: directory, env: process.env });

    const env = { ...process.env };
    if (databaseName === 'mongodb') {
      env.MONGO_URL = 'mongodb://127.0.0.1:27017/test_db?serverSelectionTimeoutMS=2000';
    } else if (orm === 'prisma') {
      env.DATABASE_URL = databaseName === 'postgresql'
        ? 'postgresql://testuser:testpass@127.0.0.1:5432/test_db'
        : 'mysql://testuser:testpass@127.0.0.1:3306/test_db';
    } else {
      Object.assign(env, {
        DB_HOST: '127.0.0.1',
        DB_PORT: databaseName === 'postgresql' ? '5432' : '3306',
        DB_NAME: 'test_db',
        DB_USER: 'testuser',
        DB_PASSWORD: 'testpass'
      });
    }

    // Test startup only after real connection; verify HTTP readiness and graceful exit.
    await startServer(directory, env, port, true);

    // Test that invalid database configuration prevents the HTTP server from listening.
    const invalid = { ...env };
    if (databaseName === 'mongodb') {
      invalid.MONGO_URL = 'mongodb://127.0.0.1:1/test_db?serverSelectionTimeoutMS=800';
    } else if (orm === 'prisma') {
      invalid.DATABASE_URL = databaseName === 'postgresql'
        ? 'postgresql://testuser:testpass@127.0.0.1:1/test_db?connect_timeout=2'
        : 'mysql://testuser:testpass@127.0.0.1:1/test_db';
    } else {
      invalid.DB_PORT = '1';
    }
    await startServer(directory, invalid, port, false);
    console.log('PASS real database startup, health, shutdown, and connection failure: ' + databaseName + '/' + orm);
  } finally {
    await fs.rm(root, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
