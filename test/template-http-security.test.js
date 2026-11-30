'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.CORS_ORIGINS = 'https://trusted.example.com';
process.env.NODE_ENV = 'production';

const app = require('../templates/express/src/app');

function request(server, { path = '/', method = 'GET', headers = {}, body } = {}) {
  const address = server.address();
  const payload = body === undefined ? undefined : Buffer.from(body);

  return new Promise((resolve, reject) => {
    const req = http.request({
      host: '127.0.0.1',
      port: address.port,
      path,
      method,
      headers: {
        ...(payload ? { 'content-length': payload.length } : {}),
        ...headers
      }
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8')
        });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('HTTP integration: permits configured CORS origin and rejects unlisted origin', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const allowed = await request(server, {
    path: '/api/health',
    headers: { Origin: 'https://trusted.example.com' }
  });
  assert.equal(allowed.statusCode, 200);
  assert.equal(allowed.headers['access-control-allow-origin'], 'https://trusted.example.com');

  const denied = await request(server, {
    path: '/api/health',
    headers: { Origin: 'https://untrusted.example.com' }
  });
  assert.equal(denied.statusCode, 200);
  assert.equal(denied.headers['access-control-allow-origin'], undefined);
});

test('HTTP integration: oversized JSON payload is rejected', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const oversizedBody = JSON.stringify({ value: 'x'.repeat(110 * 1024) });
  const result = await request(server, {
    path: '/api/health',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: oversizedBody
  });

  assert.equal(result.statusCode, 413);
  assert.equal(result.body.includes('x'.repeat(100)), false);
});

test('HTTP integration: request logs omit query-string values', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const originalWrite = process.stdout.write;
  let capturedOutput = '';

  process.stdout.write = function patchedWrite(chunk, ...args) {
    capturedOutput += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk);
    return originalWrite.call(this, chunk, ...args);
  };

  try {
    const result = await request(server, {
      path: '/not-a-route?token=do-not-log-this-secret'
    });
    assert.equal(result.statusCode, 404);
  } finally {
    process.stdout.write = originalWrite;
  }

  assert.match(capturedOutput, /GET \/not-a-route 404/);
  assert.equal(capturedOutput.includes('do-not-log-this-secret'), false);
});

test('HTTP integration: health endpoint remains available without an Origin header', async (t) => {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));

  const result = await request(server, { path: '/api/health' });
  assert.equal(result.statusCode, 200);
  assert.deepEqual(JSON.parse(result.body), {
    success: true,
    message: 'API is healthy'
  });
});
