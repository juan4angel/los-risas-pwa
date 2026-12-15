import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const roots = ['backend', 'frontend/js', 'tests', 'scripts'];
const files = [];

async function collect(directory) {
  let entries;
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(fullPath);
    else if (/\.(?:js|mjs)$/.test(entry.name)) files.push(fullPath);
  }
}

for (const root of roots) await collect(root);
files.push('frontend/service-worker.js');
const uniqueFiles = [...new Set(files)].sort();
let failed = false;

for (const file of uniqueFiles) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write(`✗ ${file}\n${result.stderr || result.stdout}`);
  } else {
    process.stdout.write(`✓ ${file}\n`);
  }
}

if (failed) process.exitCode = 1;
else process.stdout.write(`Sintaxis correcta: ${uniqueFiles.length} archivos.\n`);
