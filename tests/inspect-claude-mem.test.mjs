import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { inspectClaudeMem } from '../scripts/lib/inspect-claude-mem.mjs';

function fixture(t, version = '17.17.0') {
  const home = mkdtempSync(join(tmpdir(), 'dsh-kit-test-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const plugins = join(home, 'plugins');
  const root = join(plugins, 'marketplaces', 'thedotmack');
  const write = (path, data = '') => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, data);
  };
  write(join(root, 'dsh', 'package.json'), JSON.stringify({ name: '@claude-mem/dsh', version }));
  for (const file of ['lib/index.js', 'cordis.patch.yml', 'transcript-schema.json']) {
    write(join(root, 'dsh', file));
  }
  return { root, write, cached: join(plugins, 'cache', 'thedotmack', 'claude-mem', version, 'scripts', 'worker-service.cjs'), fallback: join(root, 'plugin', 'scripts', 'worker-service.cjs') };
}

test('fresh install selects the matching cached worker', (t) => {
  const f = fixture(t);
  f.write(f.cached);
  f.write(f.fallback);
  assert.deepEqual(inspectClaudeMem(f.root, '17.17.0'), { version: '17.17.0', worker: f.cached });
});

test('an existing older or manual install uses the marketplace worker fallback', (t) => {
  const f = fixture(t, '15.9.0');
  f.write(f.fallback);
  assert.deepEqual(inspectClaudeMem(f.root), { version: '15.9.0', worker: f.fallback });
  assert.throws(() => inspectClaudeMem(f.root, '17.17.0'), /Expected Claude-Mem 17/);
});

test('a missing schema or worker blocks linking', (t) => {
  const f = fixture(t);
  assert.throws(() => inspectClaudeMem(f.root), /worker script is missing/);
  f.write(f.cached);
  rmSync(join(f.root, 'dsh', 'transcript-schema.json'));
  assert.throws(() => inspectClaudeMem(f.root), /Missing DSH bundle file/);
});
