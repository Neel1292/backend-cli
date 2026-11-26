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

async function generateProject({ destination, projectName, port }) {
  const templateRoot = path.resolve(__dirname, '../../templates/express');
  const files = await walk(templateRoot);
  let createdDirectory = false;

  try {
    try {
      await fs.access(destination);
    } catch {
      await fs.mkdir(destination, { recursive: false });
      createdDirectory = true;
    }

    for (const relativePath of files) {
      const source = path.join(templateRoot, relativePath);
      const target = path.join(destination, relativePath);
      await fs.mkdir(path.dirname(target), { recursive: true });
      const content = await fs.readFile(source, 'utf8');
      const rendered = content
        .replaceAll('{{PROJECT_NAME}}', projectName)
        .replaceAll('{{PORT}}', String(port));
      await fs.writeFile(target, rendered, { flag: 'wx' });
    }
  } catch (error) {
    // Never remove or overwrite user files. A newly-created destination is left
    // in place if generation fails so any successfully written files remain recoverable.
    throw new Error(`Project generation failed: ${error.message}`);
  }
}

module.exports = { generateProject };
