'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

test('generated README contains a valid health response example', async () => {
  const readmePath = path.resolve(__dirname, '../templates/express/README.md');
  const readme = (await fs.readFile(readmePath, 'utf8')).replace(/\r\n/g, '\n');
  const marker = 'Example response:\n\n```json\n';
  const jsonStart = readme.indexOf(marker);

  assert.notEqual(jsonStart, -1, 'Expected a fenced JSON health response example.');
  const contentStart = jsonStart + marker.length;
  const contentEnd = readme.indexOf('\n```', contentStart);

  assert.notEqual(contentEnd, -1, 'Expected the JSON code block to close.');
  assert.deepEqual(JSON.parse(readme.slice(contentStart, contentEnd)), {
    success: true,
    message: 'API is healthy'
  });
});

test('generated README documents each supported environment variable in the table', async () => {
  const readmePath = path.resolve(__dirname, '../templates/express/README.md');
  const readme = await fs.readFile(readmePath, 'utf8');

  assert.ok(readme.includes('| NODE_ENV | Application environment | development |'));
  assert.ok(readme.includes('| PORT | Server port | {{PORT}} |'));
  assert.ok(readme.includes('| CORS_ORIGINS | Comma-separated browser origins allowed to access the API | Empty (no cross-origin browser access) |'));
});
