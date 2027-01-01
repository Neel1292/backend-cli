'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const { generateProject } = require('../src/generators/project');
const { resolveDatabase, getDependencies } = require('../src/utils/database');
const { parseArgs } = require('../src/utils/validation');

const configurations = [
  ...['postgresql', 'mysql'].flatMap(database =>
    ['prisma', 'drizzle', 'sequelize', 'typeorm', 'native'].map(orm =>
      ({ dbType: 'sql', database, orm }))),
  ...['mongoose', 'native'].map(orm =>
    ({ dbType: 'nosql', database: 'mongodb', orm }))
];

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'server-setup-db-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return path.join(root, 'app');
}

for (const configuration of [null, ...configurations]) {
  const description = configuration ? configuration.database + '/' + configuration.orm : 'no database';
  test('scaffolds ' + description + ' without impacting other selections', async t => {
    const destination = await fixture(t);
    const database = configuration && resolveDatabase(configuration);
    await generateProject({ destination, projectName: 'app', port: 8080, database });
    const read = relative => fs.readFile(path.join(destination, relative), 'utf8');
    const env = await read('.env');
    const example = await read('.env.example');
    const pkg = JSON.parse(await read('package.json'));
    const server = await read('src/server.js');
    const ignore = await read('.gitignore');

    assert.match(env, /^PORT=8080$/m);
    assert.equal(env, example);
    assert.match(ignore, /^\.env$/m);
    assert.match(ignore, /^!\.env\.example$/m);
    new vm.Script(server);

    if (!database) {
      assert.doesNotMatch(env, /^(DB_|DATABASE_URL|MONGO_URL)/m);
      assert.doesNotMatch(server, /connectDatabase/);
      assert.equal(pkg.dependencies.pg, undefined);
      assert.equal(pkg.dependencies.mongoose, undefined);
      await assert.rejects(fs.access(path.join(destination, 'src/database')), { code: 'ENOENT' });
      return;
    }

    assert.match(server, /await connectDatabase/);
    const dependencies = getDependencies(database);
    for (const [name, version] of Object.entries(dependencies.dependencies)) {
      assert.equal(pkg.dependencies[name], version);
    }
    for (const [name, version] of Object.entries(dependencies.devDependencies)) {
      assert.equal(pkg.devDependencies[name], version);
    }
    new vm.Script(await read('src/database/connection.js'));
    if (database.database === 'mongodb') {
      assert.match(env, /^MONGO_URL=/m);
      assert.doesNotMatch(env, /^DB_HOST=/m);
      assert.doesNotMatch(env, /^DATABASE_URL=/m);
    } else if (database.orm === 'prisma') {
      assert.match(env, /^DATABASE_URL=/m);
      assert.doesNotMatch(env, /^DB_HOST=/m);
      assert.match(await read('prisma/schema.prisma'), /provider = "(postgresql|mysql)"/);
      assert.equal(pkg.scripts['db:generate'], 'prisma generate');
    } else {
      assert.match(env, /^DB_HOST=/m);
      assert.match(env, /^DB_PASSWORD=/m);
      assert.doesNotMatch(env, /^DATABASE_URL=/m);
    }
    if (database.orm === 'drizzle') {
      new vm.Script(await read('drizzle.config.js'));
      assert.equal(pkg.scripts['db:migrate'], 'drizzle-kit migrate');
    }
    if (database.orm === 'typeorm') {
      assert.match(await read('src/database/connection.js'), /synchronize: false/);
    }
  });
}

test('existing environment file is never overwritten and partial files roll back', async t => {
  const destination = await fixture(t);
  await fs.mkdir(destination);
  await fs.writeFile(path.join(destination, '.env'), 'KEEP_ME=1\n');
  await assert.rejects(generateProject({ destination, projectName: 'app', port: 8000 }), /generation failed/i);
  assert.equal(await fs.readFile(path.join(destination, '.env'), 'utf8'), 'KEEP_ME=1\n');
  assert.deepEqual(await fs.readdir(destination), ['.env']);
});

test('database arguments infer types, validate adapters, and respect npm flags', () => {
  assert.equal(parseArgs(['app', '--db', 'mongodb', '--orm', 'mongoose'], {}).dbType, 'nosql');
  const parsed = parseArgs(['app'], { npm_config_db: 'mysql', npm_config_orm: 'sequelize' });
  assert.equal(parsed.dbType, 'sql');
  assert.equal(parsed.database, 'mysql');
  assert.equal(parsed.orm, 'sequelize');
  assert.throws(() => parseArgs(['app', '--db-type', 'sql', '--db', 'mongodb'], {}), /incompatible/);
  assert.throws(() => resolveDatabase({ dbType: 'sql', database: 'mysql', orm: 'mongoose' }), /requires --orm/);
});

test('incomplete database flags fail without creating a project in non-interactive mode', async t => {
  const destination = await fixture(t);
  const cwd = path.dirname(destination);
  const cli = path.resolve(__dirname, '../bin/cli.js');
  const result = spawnSync(process.execPath, [cli, 'app', '--db', 'mysql'], {
    cwd,
    encoding: 'utf8',
    windowsHide: true,
    env: { ...process.env, npm_config_db: '', npm_config_orm: '', npm_config_db_type: '' }
  });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /incomplete/i);
  await assert.rejects(fs.access(destination), { code: 'ENOENT' });
});

test('explicit valid database flags generate a working structure in non-interactive mode', async t => {
  const destination = await fixture(t);
  const cli = path.resolve(__dirname, '../bin/cli.js');
  const result = spawnSync(process.execPath, [
    cli, 'app', '--db', 'mongodb', '--orm', 'mongoose'
  ], {
    cwd: path.dirname(destination),
    encoding: 'utf8',
    windowsHide: true,
    env: { ...process.env, npm_config_db: '', npm_config_orm: '', npm_config_db_type: '' }
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(await fs.readFile(path.join(destination, '.env'), 'utf8'), /MONGO_URL/);
});
