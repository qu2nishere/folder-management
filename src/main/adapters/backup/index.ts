import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import type { BrowserWindow } from 'electron';
import { resolveMigrationsDir, type DatabaseContext } from '@main/database';
import { AppError } from '@main/security';

export interface BackupDialogAdapter {
  pickSavePath(defaultFileName: string): Promise<string | null>;
  pickOpenPath(): Promise<string | null>;
}

export interface RestoreOptions {
  recoveryDir?: string;
  /** Test hook to simulate failure during file replacement / reopen and verify rollback. */
  afterReplaceHook?: () => void;
}

const REQUIRED_CORE_TABLES = ['schema_migrations', 'projects', 'resources'];

function listKnownMigrations(migrationsDir?: string): Set<string> {
  const dir = resolveMigrationsDir(migrationsDir);
  return new Set(fs.readdirSync(dir).filter((f) => f.endsWith('.sql')));
}

function removeWalArtifacts(dbPath: string): void {
  for (const suffix of ['-wal', '-shm']) {
    const file = `${dbPath}${suffix}`;
    if (fs.existsSync(file)) {
      fs.rmSync(file, { force: true });
    }
  }
}

export function validateBackupFile(
  sourcePath: string,
  migrationsDir?: string,
): void {
  const trimmed = sourcePath.trim();
  if (!trimmed || !fs.existsSync(trimmed) || !fs.statSync(trimmed).isFile()) {
    throw new AppError('NOT_FOUND', 'Không tìm thấy file sao lưu được chọn');
  }

  let probeDb: Database.Database | null = null;
  try {
    probeDb = new Database(trimmed, { readonly: true, fileMustExist: true });

    const integrityRow = probeDb
      .prepare('PRAGMA integrity_check')
      .get() as { integrity_check?: string } | undefined;
    if (!integrityRow || integrityRow.integrity_check !== 'ok') {
      throw new AppError(
        'VALIDATION_ERROR',
        'File sao lưu bị hỏng (không vượt qua kiểm tra toàn vẹn SQLite)',
      );
    }

    const tableRows = probeDb
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all() as Array<{ name: string }>;
    const tableSet = new Set(tableRows.map((r) => r.name));

    for (const required of REQUIRED_CORE_TABLES) {
      if (!tableSet.has(required)) {
        throw new AppError(
          'VALIDATION_ERROR',
          'File sao lưu không đúng định dạng cơ sở dữ liệu Project Hub',
        );
      }
    }

    const applied = probeDb
      .prepare('SELECT version FROM schema_migrations')
      .all() as Array<{ version: string }>;
    if (applied.length === 0) {
      throw new AppError(
        'VALIDATION_ERROR',
        'File sao lưu không có thông tin phiên bản schema hợp lệ',
      );
    }

    const known = listKnownMigrations(migrationsDir);
    for (const row of applied) {
      if (!known.has(row.version)) {
        throw new AppError(
          'VALIDATION_ERROR',
          `File sao lưu chứa phiên bản schema không tương thích (${row.version})`,
        );
      }
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(
      'VALIDATION_ERROR',
      'File được chọn không phải file sao lưu SQLite hợp lệ của Project Hub',
    );
  } finally {
    if (probeDb && probeDb.open) {
      probeDb.close();
    }
  }
}

export async function exportSqliteBackup(
  db: Database.Database,
  destinationPath: string,
): Promise<string> {
  const resolved = path.resolve(destinationPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  removeWalArtifacts(resolved);
  await db.backup(resolved);
  return resolved;
}

export async function restoreSqliteBackup(
  ctx: DatabaseContext,
  sourcePath: string,
  options: RestoreOptions = {},
): Promise<{ restoredFrom: string; preRestoreBackupPath: string }> {
  const resolvedSource = path.resolve(sourcePath);
  const resolvedTarget = path.resolve(ctx.dbPath);

  if (ctx.dbPath === ':memory:') {
    throw new AppError(
      'VALIDATION_ERROR',
      'Không hỗ trợ khôi phục file đối với cơ sở dữ liệu trong bộ nhớ',
    );
  }

  if (resolvedSource.toLowerCase() === resolvedTarget.toLowerCase()) {
    throw new AppError(
      'VALIDATION_ERROR',
      'File sao lưu không thể trùng với file cơ sở dữ liệu đang chạy',
    );
  }

  // Step 1: Validate backup file BEFORE touching the live database
  validateBackupFile(resolvedSource, ctx.options.migrationsDir);

  // Step 2: Create safety pre-restore snapshot using SQLite Online Backup API
  const recoveryDir =
    options.recoveryDir ?? path.join(path.dirname(resolvedTarget), 'pre-restore-backups');
  fs.mkdirSync(recoveryDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const preRestoreBackupPath = path.join(recoveryDir, `pre-restore-${stamp}.sqlite`);
  await ctx.db.backup(preRestoreBackupPath);

  // Step 3 & 4: Close live DB, replace file, and reopen (with automatic rollback on failure)
  try {
    ctx.close();
    removeWalArtifacts(resolvedTarget);
    fs.copyFileSync(resolvedSource, resolvedTarget);
    options.afterReplaceHook?.();
    ctx.reopen();
    return {
      restoredFrom: resolvedSource,
      preRestoreBackupPath,
    };
  } catch (error) {
    // Step 5: Automatic rollback to pre-restore snapshot
    try {
      ctx.close();
      removeWalArtifacts(resolvedTarget);
      if (fs.existsSync(preRestoreBackupPath)) {
        fs.copyFileSync(preRestoreBackupPath, resolvedTarget);
      }
      ctx.reopen();
    } catch {
      // Best-effort rollback; surface clear error to caller
    }

    if (error instanceof AppError) throw error;
    throw new AppError(
      'INTERNAL_ERROR',
      'Khôi phục thất bại — hệ thống đã tự động khôi phục lại dữ liệu trước đó',
    );
  }
}

export function createElectronBackupDialogAdapter(
  getWindow: () => BrowserWindow | null,
): BackupDialogAdapter {
  return {
    async pickSavePath(defaultFileName: string): Promise<string | null> {
      const { dialog } = await import('electron');
      const win = getWindow();
      const options = {
        title: 'Xuất bản sao lưu Project Hub',
        defaultPath: defaultFileName,
        filters: [{ name: 'SQLite Backup', extensions: ['sqlite', 'db'] }],
      };
      const result = win
        ? await dialog.showSaveDialog(win, options)
        : await dialog.showSaveDialog(options);
      if (result.canceled || !result.filePath) return null;
      return result.filePath;
    },

    async pickOpenPath(): Promise<string | null> {
      const { dialog } = await import('electron');
      const win = getWindow();
      const options = {
        title: 'Chọn file sao lưu để khôi phục',
        properties: ['openFile' as const],
        filters: [{ name: 'SQLite Backup', extensions: ['sqlite', 'db'] }],
      };
      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options);
      if (result.canceled || result.filePaths.length === 0) return null;
      return result.filePaths[0];
    },
  };
}
