import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// Exact frozen legacy archive or explicit exclusion files that already existed on main
// as of 2026-12-25. Never add new files here; Alpaca was permanently retired in #5197.
const FROZEN_ALPACA_ALLOWLIST = new Set([
  'scripts/pc-writer/alpaca-incremental.mjs',
  'scripts/pc-writer/api-connection-health.mjs',
  'scripts/pc-writer/asset-r10-new-symbol-backfill-research.mjs',
  'scripts/pc-writer/quota-policy.mjs',
  'scripts/pc-writer/sector-fear-greed-r3-etf-incremental.mjs',
  'scripts/pc-writer/sector-provisional-cycle.mjs',
  'worker/api-connection-health.mjs',
]);

const FORBIDDEN_RE = /alpaca-incremental\.mjs|data\.alpaca\.markets|api\.alpaca\.markets/i;
const SOURCE_DIRS = ['app', 'lib', 'worker', 'scripts/pc-writer'];

function walkFiles(relDir, out = []) {
  if (!fs.existsSync(relDir)) return out;
  for (const entry of fs.readdirSync(relDir, { withFileTypes: true })) {
    const rel = path.posix.join(relDir.replace(/\\/g, '/'), entry.name);
    if (entry.isDirectory()) walkFiles(rel, out);
    else if (/\.(mjs|cjs|js|ts|tsx)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

test('AGENTS.md records the permanent #5197 Alpaca retirement ban', () => {
  const agents = fs.readFileSync('AGENTS.md', 'utf8');
  assert.match(agents, /Alpaca — 전면 사용 금지 및 공식 폐기/);
  assert.match(agents, /#5197/);
  assert.match(agents, /alpacaPresent=false/);
});

test('no new production file imports alpaca-incremental.mjs or calls Alpaca endpoints', () => {
  const violations = [];
  for (const dir of SOURCE_DIRS) {
    for (const file of walkFiles(dir)) {
      if (FROZEN_ALPACA_ALLOWLIST.has(file)) continue;
      const content = fs.readFileSync(file, 'utf8');
      if (FORBIDDEN_RE.test(content)) violations.push(file);
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Alpaca is permanently banned (#5197). Remove Alpaca import/endpoint from: ${violations.join(', ')}`
  );
});

test('docs/plans and 2026-12-25+ docs never propose reusing alpaca-incremental.mjs', () => {
  const docFiles = [];
  if (fs.existsSync('docs')) {
    for (const entry of fs.readdirSync('docs', { withFileTypes: true })) {
      if (entry.isFile() && /2026122[5-9]|202[7-9]/.test(entry.name) && entry.name.endsWith('.md')) {
        docFiles.push(path.posix.join('docs', entry.name));
      }
    }
  }
  if (fs.existsSync('docs/plans')) {
    for (const entry of fs.readdirSync('docs/plans', { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.md')) {
        docFiles.push(path.posix.join('docs/plans', entry.name));
      }
    }
  }
  const violations = [];
  for (const file of docFiles) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (/alpaca-incremental\.mjs/i.test(line) && !/(금지|폐기|보존|제외|차단|ban|retired)/i.test(line)) {
        violations.push(`${file}:${i + 1}`);
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Docs must not propose reusing alpaca-incremental.mjs (#5197): ${violations.join(', ')}`
  );
});
