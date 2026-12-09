import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const aliasPlugin = {
  name: 'tsconfig-path-alias',
  setup(build) {
    build.onResolve({ filter: /^@(shared|main|preload|renderer)\// }, (args) => {
      const [, prefix, rest] = args.path.match(/^@(shared|main|preload|renderer)\/(.+)$/) ?? [];
      if (!prefix || !rest) return null;
      const basePath = path.resolve(rootDir, 'src', prefix, rest);
      const candidates = [
        basePath,
        `${basePath}.ts`,
        `${basePath}.tsx`,
        path.join(basePath, 'index.ts'),
        path.join(basePath, 'index.tsx'),
      ];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          return { path: candidate };
        }
      }
      return null;
    });
  },
};

function copyMigrations() {
  const srcDir = path.resolve(rootDir, 'src/main/database/migrations');
  const outDir = path.resolve(rootDir, 'dist/main/migrations');
  fs.mkdirSync(outDir, { recursive: true });
  if (!fs.existsSync(srcDir)) return;
  for (const entry of fs.readdirSync(srcDir)) {
    if (entry.endsWith('.sql')) {
      fs.copyFileSync(path.join(srcDir, entry), path.join(outDir, entry));
    }
  }
}

export async function buildElectron({ watch = false } = {}) {
  const common = {
    bundle: true,
    platform: 'node',
    format: 'cjs',
    sourcemap: true,
    target: 'node22',
    plugins: [aliasPlugin],
  };

  const mainOptions = {
    ...common,
    entryPoints: [path.resolve(rootDir, 'src/main/index.ts')],
    outfile: path.resolve(rootDir, 'dist/main/index.cjs'),
    external: ['electron', 'better-sqlite3'],
  };

  const preloadOptions = {
    ...common,
    entryPoints: [path.resolve(rootDir, 'src/preload/index.ts')],
    outfile: path.resolve(rootDir, 'dist/preload/index.cjs'),
    external: ['electron'],
  };

  copyMigrations();

  if (watch) {
    const mainCtx = await esbuild.context(mainOptions);
    const preloadCtx = await esbuild.context(preloadOptions);
    await Promise.all([mainCtx.watch(), preloadCtx.watch()]);
    return { mainCtx, preloadCtx };
  }

  await Promise.all([esbuild.build(mainOptions), esbuild.build(preloadOptions)]);
  return null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildElectron().catch((err) => {
    console.error('[build-electron] Failed:', err);
    process.exit(1);
  });
}
