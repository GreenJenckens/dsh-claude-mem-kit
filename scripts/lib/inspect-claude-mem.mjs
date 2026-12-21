import { statSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const isFile = (file) => statSync(file, { throwIfNoEntry: false })?.isFile() ?? false;
const exactVersion = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

export function inspectClaudeMem(marketplace, expected) {
  const bundle = join(marketplace, 'dsh');
  const manifest = JSON.parse(readFileSync(join(bundle, 'package.json'), 'utf8'));
  if (manifest.name !== '@claude-mem/dsh' || typeof manifest.version !== 'string' || !exactVersion.test(manifest.version)) {
    throw new Error('Invalid @claude-mem/dsh package metadata');
  }
  if (expected && exactVersion.test(expected) && expected !== manifest.version) {
    throw new Error(`Expected Claude-Mem ${expected}, found ${manifest.version}`);
  }
  for (const part of ['lib/index.js', 'cordis.patch.yml', 'transcript-schema.json']) {
    if (!isFile(join(bundle, part))) throw new Error(`Missing DSH bundle file: ${part}`);
  }
  const plugins = dirname(dirname(marketplace));
  const cached = join(plugins, 'cache', 'thedotmack', 'claude-mem', manifest.version, 'scripts', 'worker-service.cjs');
  const fallback = join(marketplace, 'plugin', 'scripts', 'worker-service.cjs');
  const worker = [cached, fallback].find(isFile);
  if (!worker) throw new Error('Claude-Mem worker script is missing');
  return { version: manifest.version, worker };
}
import { pathToFileURL } from 'node:url';
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(inspectClaudeMem(process.argv[2], process.argv[3])));
  } catch (error) {
    console.error(`[kit] ${error.message}`);
    process.exitCode = 1;
  }
}
