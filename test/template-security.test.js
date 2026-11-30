'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const templateRoot = path.resolve(__dirname, '../templates/express');
const errorHandler = require('../templates/express/src/middlewares/error.middleware');
const notFound = require('../templates/express/src/middlewares/not-found.middleware');
const { getHealth } = require('../templates/express/src/controllers/health.controller');

function responseStub() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test('404 response does not reflect the requested URL or query string', () => {
  const res = responseStub();

  notFound({ method: 'GET', originalUrl: '/private?token=secret' }, res);

  assert.equal(res.statusCode, 404);
  assert.deepEqual(res.body, { success: false, message: 'Route not found' });
  assert.equal(JSON.stringify(res.body).includes('secret'), false);
});

test('unexpected errors return a generic response without internal details', () => {
  const res = responseStub();
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    errorHandler(new Error('database password leaked'), {}, res);
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { success: false, message: 'Internal server error' });
});

test('only explicitly exposed 4xx errors can return a client-safe message', () => {
  const res = responseStub();

  errorHandler(
    Object.assign(new Error('Invalid email address'), { statusCode: 400, expose: true }),
    {},
    res
  );

  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { success: false, message: 'Invalid email address' });
});

test('unsafe status codes and unexposed client errors become generic server errors', () => {
  const res = responseStub();
  const originalConsoleError = console.error;
  console.error = () => {};

  try {
    errorHandler(Object.assign(new Error('private details'), { statusCode: 200 }), {}, res);
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { success: false, message: 'Internal server error' });
});

test('health response exposes only the basic health status', () => {
  const res = responseStub();

  getHealth({ app: { get: () => 'production' } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { success: true, message: 'API is healthy' });
  assert.equal(Object.hasOwn(res.body, 'environment'), false);
});

test('Express app configures restrictive CORS and explicit parser limits', async () => {
  const appSource = await fs.readFile(path.join(templateRoot, 'src/app.js'), 'utf8');

  assert.match(appSource, /process\.env\.CORS_ORIGINS/);
  assert.match(appSource, /express\.json\(\{\s*limit:\s*'100kb'/);
  assert.match(appSource, /express\.urlencoded\(\{\s*extended:\s*false,\s*limit:\s*'100kb',\s*parameterLimit:\s*100/);
  assert.ok(appSource.includes("morgan.token('safe-url'"));
  assert.match(appSource, /:method :safe-url :status/);
});

test('generated environment example documents CORS configuration', async () => {
  const example = await fs.readFile(path.join(templateRoot, '.env.example'), 'utf8');

  assert.match(example, /CORS_ORIGINS=/);
  assert.match(example, /Leave empty to disable cross-origin browser access/);
});
