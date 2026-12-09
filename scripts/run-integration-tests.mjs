import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Run integration tests with Electron's Node runtime if better-sqlite3 was rebuilt for Electron,
// or with standard Node otherwise.
const vitestEntry = path.resolve(rootDir, 'node_modules/vitest/vitest.mjs');

function canLoadBetterSqlite3InNode() {
  const probe = spawnSync(
    process.execPath,
    ['-e', "const DB = require('better-sqlite3'); new DB(':memory:').close();"],
    { cwd: rootDir, stdio: 'ignore' },
  );
  return probe.status === 0;
}

let runner = process.execPath;
const env = { ...process.env };

if (!canLoadBetterSqlite3InNode()) {
  const { default: electronPath } = await import('electron');
  runner = String(electronPath);
  env.ELECTRON_RUN_AS_NODE = '1';
}

const result = spawnSync(runner, [vitestEntry, 'run', 'tests/integration'], {
  cwd: rootDir,
  stdio: 'inherit',
  env,
});

process.exit(result.status ?? 1);
