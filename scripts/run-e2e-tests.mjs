import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const e2eDir = path.resolve(rootDir, 'tests/e2e');

const e2eFiles = fs
  .readdirSync(e2eDir)
  .filter((f) => f.endsWith('.e2e.mjs'))
  .sort((a, b) => a.localeCompare(b));

for (const file of e2eFiles) {
  console.log(`\n=== Running E2E: ${file} ===`);
  const result = spawnSync(process.execPath, [path.join(e2eDir, file)], {
    cwd: rootDir,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}
