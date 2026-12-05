import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { VERSION } from '../version.js';

const root = new URL('../', import.meta.url);

test('version.js exports a version number', () => {
  assert.match(VERSION, /^\d+\.\d+\.\d+$/);
});

test('the service worker saves every app file for offline use', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const shell = JSON.parse(sw.match(/const SHELL = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));
  const files = readdirSync(root).filter(f => /\.(html|js|css|webmanifest)$/.test(f) && f !== 'sw.js' && !f.startsWith('.'));
  for (const f of files) assert.ok(shell.includes(f), `${f} is missing from SHELL in sw.js`);
});
