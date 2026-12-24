'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { getDependencies, getEnvironment, getOptionalFiles, getServerSource } = require('../utils/database');

async function walk(directory, base = directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(absolute, base));
    else files.push(path.relative(base, absolute).split(path.sep).join('/'));
  }
  return files;
}

async function ensureDirectory(directory, createdDirectories) {
  try {
    await fs.mkdir(directory);
    createdDirectories.push(directory);
  } catch (error) {
    if (error.code === 'EEXIST') {
      const stats = await fs.stat(directory);
      if (!stats.isDirectory()) throw new Error('The path "' + directory + '" exists and is not a directory.');
      return;
    }
    if (error.code !== 'ENOENT') throw error;
    const parent = path.dirname(directory);
    if (parent === directory) throw error;
    await ensureDirectory(parent, createdDirectories);
    await ensureDirectory(directory, createdDirectories);
  }
}

async function removeCreatedArtifacts(createdFiles, createdDirectories) {
  const cleanupErrors = [];
  for (const file of createdFiles.reverse()) {
    try { await fs.unlink(file); } catch (error) { if (error.code !== 'ENOENT') cleanupErrors.push(error); }
  }
  for (const directory of createdDirectories.reverse()) {
    try { await fs.rmdir(directory); } catch (error) {
      if (error.code !== 'ENOENT' && error.code !== 'ENOTEMPTY') cleanupErrors.push(error);
    }
  }
  return cleanupErrors;
}

async function generateProject({ destination, projectName, port, database = null }) {
  const templateRoot = path.resolve(__dirname, '../../templates/express');
  const templateFiles = (await walk(templateRoot)).sort();
  const optionalFiles = getOptionalFiles(database);
  const files = new Map();

  for (const relativePath of templateFiles) {
    let content = await fs.readFile(path.join(templateRoot, relativePath), 'utf8');
    content = content.replaceAll('{{PROJECT_NAME}}', projectName).replaceAll('{{PORT}}', String(port));

    if (database && (relativePath === '.env' || relativePath === '.env.example')) {
      content = content.trimEnd() + getEnvironment(database);
    }
    if (database && relativePath === '.gitignore') {
      content = 'node_modules/\n.env\n.env.*\n*.env\n*.env.*\n!.env.example\ncoverage/\n.DS_Store\n';
    }
    if (database && relativePath === 'package.json') {
      const packageJson = JSON.parse(content);
      const additions = getDependencies(database);
      Object.assign(packageJson.dependencies, additions.dependencies);
      Object.assign(packageJson.devDependencies, additions.devDependencies);
      if (database.orm === 'prisma') packageJson.scripts['db:generate'] = 'prisma generate';
      if (database.orm === 'drizzle') {
        packageJson.scripts['db:generate'] = 'drizzle-kit generate';
        packageJson.scripts['db:migrate'] = 'drizzle-kit migrate';
        packageJson.scripts['db:studio'] = 'drizzle-kit studio';
      }
      content = JSON.stringify(packageJson, null, 2) + '\n';
    }
    if (relativePath === '.env.example') content = content.replace(/^PORT=.*$/m, 'PORT=' + port);
    files.set(relativePath, content);
  }

  // Keep user environment files out of Git; generated .env is exclusively created (wx).
  files.set('.env', files.get('.env.example'));
  for (const [relativePath, content] of Object.entries(optionalFiles)) files.set(relativePath, content);
  if (database) files.set('src/server.js', getServerSource(database));

  const createdFiles = [];
  const createdDirectories = [];
  try {
    await ensureDirectory(destination, createdDirectories);
    for (const [relativePath, rendered] of [...files.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const target = path.join(destination, relativePath);
      await ensureDirectory(path.dirname(target), createdDirectories);
      const handle = await fs.open(target, 'wx');
      createdFiles.push(target);
      try { await handle.writeFile(rendered, 'utf8'); } finally { await handle.close(); }
    }
  } catch (error) {
    const cleanupErrors = await removeCreatedArtifacts(createdFiles, createdDirectories);
    const suffix = cleanupErrors.length
      ? ' Cleanup was incomplete: ' + cleanupErrors.map((item) => item.message).join('; ')
      : '';
    throw new Error('Project generation failed: ' + error.message + '.' + suffix, { cause: error });
  }
}

module.exports = { generateProject };
