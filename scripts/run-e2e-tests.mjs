import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const e2eScript = path.resolve(rootDir, 'tests/e2e/project-resource.e2e.mjs');
const result = spawnSync(process.execPath, [e2eScript], {
  cwd: rootDir,
  stdio: 'inherit',
});

process.exit(result.status ?? 1);
