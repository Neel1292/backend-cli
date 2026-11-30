'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

async function walk(directory, base = directory) {
  const entries = await fs.readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(absolute, base));
    else files.push(path.relative(base, absolute));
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
      if (!stats.isDirectory()) {
        throw new Error(`The path "${directory}" exists and is not a directory.`);
      }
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
    try {
      await fs.unlink(file);
    } catch (error) {
      if (error.code !== 'ENOENT') cleanupErrors.push(error);
    }
  }

  for (const directory of createdDirectories.reverse()) {
    try {
      await fs.rmdir(directory);
    } catch (error) {
      // A directory may now contain data created by another process. Never
      // recursively remove it during rollback.
      if (error.code !== 'ENOENT' && error.code !== 'ENOTEMPTY') {
        cleanupErrors.push(error);
      }
    }
  }

  return cleanupErrors;
}

async function generateProject({ destination, projectName, port }) {
  const templateRoot = path.resolve(__dirname, '../../templates/express');
  const files = (await walk(templateRoot)).sort();
  const createdFiles = [];
  const createdDirectories = [];

  try {
    await ensureDirectory(destination, createdDirectories);

    for (const relativePath of files) {
      const source = path.join(templateRoot, relativePath);
      const target = path.join(destination, relativePath);
      await ensureDirectory(path.dirname(target), createdDirectories);

      const content = await fs.readFile(source, 'utf8');
      const rendered = content
        .replaceAll('{{PROJECT_NAME}}', projectName)
        .replaceAll('{{PORT}}', String(port));

      // Open exclusively and record ownership immediately after creation so
      // rollback can also remove a file if writing its contents later fails.
      const handle = await fs.open(target, 'wx');
      createdFiles.push(target);
      try {
        await handle.writeFile(rendered, 'utf8');
      } finally {
        await handle.close();
      }
    }
  } catch (error) {
    const cleanupErrors = await removeCreatedArtifacts(createdFiles, createdDirectories);
    const cleanupMessage = cleanupErrors.length > 0
      ? ` Cleanup was incomplete: ${cleanupErrors.map((item) => item.message).join('; ')}`
      : '';

    throw new Error(`Project generation failed: ${error.message}.${cleanupMessage}`, { cause: error });
  }
}

module.exports = { generateProject };
