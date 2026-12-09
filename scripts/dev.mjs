import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildElectron } from './build-electron.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const devUrl = 'http://127.0.0.1:5173';

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) {
          reject(new Error(`Timed out waiting for ${url}`));
          return;
        }
        setTimeout(check, 250);
      });
    };
    check();
  });
}

async function main() {
  await buildElectron({ watch: false });

  const viteBin = path.resolve(rootDir, 'node_modules/vite/bin/vite.js');
  const viteProc = spawn(process.execPath, [viteBin], {
    cwd: rootDir,
    stdio: 'inherit',
  });

  await waitForServer(devUrl);

  const { default: electronPath } = await import('electron');
  const electronEnv = {
    ...process.env,
    VITE_DEV_SERVER_URL: devUrl,
  };
  delete electronEnv.ELECTRON_RUN_AS_NODE;

  const electronProc = spawn(String(electronPath), ['.'], {
    cwd: rootDir,
    stdio: 'inherit',
    env: electronEnv,
  });

  const cleanup = () => {
    if (!viteProc.killed) viteProc.kill();
    if (!electronProc.killed) electronProc.kill();
  };

  electronProc.on('exit', (code) => {
    cleanup();
    process.exit(code ?? 0);
  });

  process.on('SIGINT', () => {
    cleanup();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error('[dev] Failed:', err);
  process.exit(1);
});
