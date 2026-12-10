import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { BrowserWindow } from 'electron';
import { AppError } from '@main/security';
import { isValidWindowsAppExecutable } from '@shared/schemas';
import type {
  ExternalApp,
  ExternalAppCategory,
  PickExecutableResult,
} from '@shared/types';

export interface AppLauncherAdapter {
  listDetectedApps(): ExternalApp[];
  getAppIcon?(executablePath: string): Promise<string | null>;
  pickExecutable(): Promise<PickExecutableResult>;
  launch(executablePath: string, args: string[]): Promise<void>;
}

interface StaticAppCandidate {
  id: string;
  name: string;
  category: ExternalAppCategory;
  supportsFolder: boolean;
  supportsFile: boolean;
  paths: string[];
}

interface DynamicFolderAppCandidate {
  idPrefix: string;
  namePrefix: string;
  category: ExternalAppCategory;
  parentDirs: string[];
  dirPattern: RegExp;
  relativeExe: string;
}

function getWindowsEnvDirs(): {
  localAppData: string;
  programFiles: string;
  programFilesX86: string;
  windir: string;
} {
  return {
    localAppData: process.env.LOCALAPPDATA ?? '',
    programFiles: process.env.ProgramFiles ?? 'C:\\Program Files',
    programFilesX86: process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)',
    windir: process.env.WINDIR ?? 'C:\\Windows',
  };
}

function isExistingExecutableOrAlias(candidate: string): boolean {
  if (!candidate) return false;
  try {
    if (fs.statSync(candidate).isFile()) {
      return true;
    }
  } catch {
    // Windows MSIX App Execution Aliases (e.g. WindowsApps\wt.exe) are reparse points
    // where statSync throws EACCES while lstatSync succeeds.
    try {
      const lstat = fs.lstatSync(candidate);
      if (lstat.isFile() || lstat.isSymbolicLink()) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

function existingFilePath(candidates: string[]): string | null {
  for (const candidate of candidates) {
    if (isExistingExecutableOrAlias(candidate)) {
      return candidate;
    }
  }
  return null;
}

function findLatestVersionedExe(candidate: DynamicFolderAppCandidate): string | null {
  for (const parentDir of candidate.parentDirs) {
    if (!parentDir) continue;
    try {
      if (!fs.existsSync(parentDir) || !fs.statSync(parentDir).isDirectory()) {
        continue;
      }
      const entries = fs
        .readdirSync(parentDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && candidate.dirPattern.test(d.name))
        .map((d) => d.name)
        .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

      for (const folder of entries) {
        const exePath = path.join(parentDir, folder, candidate.relativeExe);
        if (fs.existsSync(exePath) && fs.statSync(exePath).isFile()) {
          return exePath;
        }
      }
    } catch {
      // Ignore unreadable system directories
    }
  }
  return null;
}

export function detectInstalledWindowsApps(): ExternalApp[] {
  if (process.platform !== 'win32') {
    return [];
  }

  const { localAppData, programFiles, programFilesX86, windir } = getWindowsEnvDirs();

  const staticCandidates: StaticAppCandidate[] = [
    {
      id: 'detected:vscode',
      name: 'Visual Studio Code',
      category: 'IDE',
      supportsFolder: true,
      supportsFile: true,
      paths: [
        localAppData ? path.join(localAppData, 'Programs', 'Microsoft VS Code', 'Code.exe') : '',
        path.join(programFiles, 'Microsoft VS Code', 'Code.exe'),
      ],
    },
    {
      id: 'detected:antigravity-ide',
      name: 'Antigravity IDE',
      category: 'IDE',
      supportsFolder: true,
      supportsFile: true,
      paths: [
        localAppData
          ? path.join(localAppData, 'Programs', 'Antigravity IDE', 'Antigravity IDE.exe')
          : '',
      ],
    },
    {
      id: 'detected:antigravity',
      name: 'Antigravity',
      category: 'IDE',
      supportsFolder: true,
      supportsFile: true,
      paths: [
        localAppData ? path.join(localAppData, 'Programs', 'Antigravity', 'Antigravity.exe') : '',
        path.join(programFiles, 'Antigravity', 'Antigravity.exe'),
      ],
    },
    {
      id: 'detected:cursor',
      name: 'Cursor',
      category: 'IDE',
      supportsFolder: true,
      supportsFile: true,
      paths: [
        localAppData ? path.join(localAppData, 'Programs', 'cursor', 'Cursor.exe') : '',
        localAppData ? path.join(localAppData, 'Programs', 'Cursor', 'Cursor.exe') : '',
      ],
    },
    {
      id: 'detected:windsurf',
      name: 'Windsurf',
      category: 'IDE',
      supportsFolder: true,
      supportsFile: true,
      paths: [
        localAppData ? path.join(localAppData, 'Programs', 'Windsurf', 'Windsurf.exe') : '',
      ],
    },
    {
      id: 'detected:android-studio',
      name: 'Android Studio',
      category: 'IDE',
      supportsFolder: true,
      supportsFile: true,
      paths: [path.join(programFiles, 'Android', 'Android Studio', 'bin', 'studio64.exe')],
    },
    {
      id: 'detected:windows-terminal',
      name: 'Windows Terminal',
      category: 'TERMINAL',
      supportsFolder: true,
      supportsFile: false,
      paths: [
        localAppData ? path.join(localAppData, 'Microsoft', 'WindowsApps', 'wt.exe') : '',
      ],
    },
    {
      id: 'detected:sublime-text',
      name: 'Sublime Text',
      category: 'EDITOR',
      supportsFolder: true,
      supportsFile: true,
      paths: [
        path.join(programFiles, 'Sublime Text', 'sublime_text.exe'),
        path.join(programFiles, 'Sublime Text 3', 'sublime_text.exe'),
      ],
    },
    {
      id: 'detected:notepad-plus-plus',
      name: 'Notepad++',
      category: 'EDITOR',
      supportsFolder: false,
      supportsFile: true,
      paths: [
        path.join(programFiles, 'Notepad++', 'notepad++.exe'),
        path.join(programFilesX86, 'Notepad++', 'notepad++.exe'),
      ],
    },
    {
      id: 'detected:notepad',
      name: 'Notepad',
      category: 'EDITOR',
      supportsFolder: false,
      supportsFile: true,
      paths: [path.join(windir, 'System32', 'notepad.exe')],
    },
  ];

  const dynamicCandidates: DynamicFolderAppCandidate[] = [
    {
      idPrefix: 'detected:intellij-idea',
      namePrefix: 'IntelliJ IDEA',
      category: 'IDE',
      parentDirs: [path.join(programFiles, 'JetBrains')],
      dirPattern: /^IntelliJ IDEA/i,
      relativeExe: path.join('bin', 'idea64.exe'),
    },
    {
      idPrefix: 'detected:pycharm',
      namePrefix: 'PyCharm',
      category: 'IDE',
      parentDirs: [path.join(programFiles, 'JetBrains')],
      dirPattern: /^PyCharm/i,
      relativeExe: path.join('bin', 'pycharm64.exe'),
    },
    {
      idPrefix: 'detected:webstorm',
      namePrefix: 'WebStorm',
      category: 'IDE',
      parentDirs: [path.join(programFiles, 'JetBrains')],
      dirPattern: /^WebStorm/i,
      relativeExe: path.join('bin', 'webstorm64.exe'),
    },
    {
      idPrefix: 'detected:rider',
      namePrefix: 'Rider',
      category: 'IDE',
      parentDirs: [path.join(programFiles, 'JetBrains')],
      dirPattern: /^JetBrains Rider/i,
      relativeExe: path.join('bin', 'rider64.exe'),
    },
    {
      idPrefix: 'detected:goland',
      namePrefix: 'GoLand',
      category: 'IDE',
      parentDirs: [path.join(programFiles, 'JetBrains')],
      dirPattern: /^GoLand/i,
      relativeExe: path.join('bin', 'goland64.exe'),
    },
    {
      idPrefix: 'detected:blender',
      namePrefix: 'Blender',
      category: 'TOOL',
      parentDirs: [path.join(programFiles, 'Blender Foundation')],
      dirPattern: /^Blender/i,
      relativeExe: 'blender.exe',
    },
  ];

  const found: ExternalApp[] = [];

  for (const item of staticCandidates) {
    const resolved = existingFilePath(item.paths);
    if (resolved) {
      found.push({
        id: item.id,
        name: item.name,
        executablePath: resolved,
        source: 'DETECTED',
        category: item.category,
        supportsFolder: item.supportsFolder,
        supportsFile: item.supportsFile,
        available: true,
      });
    }
  }

  for (const item of dynamicCandidates) {
    const resolved = findLatestVersionedExe(item);
    if (resolved) {
      found.push({
        id: item.idPrefix,
        name: item.namePrefix,
        executablePath: resolved,
        source: 'DETECTED',
        category: item.category,
        supportsFolder: true,
        supportsFile: true,
        available: true,
      });
    }
  }

  return found;
}

/**
 * Builds safe argv array for launching an external app against a folder or file target.
 * Never invokes a shell; arguments are passed directly to `spawn(..., { shell: false })`.
 */
export function buildSafeLaunchArgs(
  executablePath: string,
  targetPath: string,
  targetKind: 'folder' | 'file',
): string[] {
  const exeName = path.basename(executablePath).toLowerCase();
  if (exeName === 'wt.exe') {
    const dir = targetKind === 'folder' ? targetPath : path.dirname(targetPath);
    return ['-d', dir];
  }
  return [targetPath];
}

export function suggestAppNameFromExecutable(executablePath: string): string {
  const base = path.basename(executablePath, path.extname(executablePath));
  return base
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function createElectronAppLauncherAdapter(
  getWindow: () => BrowserWindow | null,
): AppLauncherAdapter {
  const mockOs = process.env.PROJECT_HUB_E2E_MOCK_OS === '1';
  const iconCache = new Map<string, string | null>();

  return {
    listDetectedApps: detectInstalledWindowsApps,

    async getAppIcon(executablePath: string): Promise<string | null> {
      const cacheKey = path.resolve(executablePath).toLowerCase();
      if (iconCache.has(cacheKey)) {
        return iconCache.get(cacheKey) ?? null;
      }

      if (!isExistingExecutableOrAlias(executablePath)) {
        iconCache.set(cacheKey, null);
        return null;
      }

      const exeName = path.basename(executablePath).toLowerCase();
      // Windows MSIX App Execution Aliases (e.g. wt.exe) return a generic blank window icon;
      // fall back to the clean Terminal glyph instead.
      if (exeName === 'wt.exe') {
        iconCache.set(cacheKey, null);
        return null;
      }

      // Prefer crisp bundled PNG app tile icon for VS Code-derived Electron IDEs when present
      const bundledPng = path.join(
        path.dirname(executablePath),
        'resources',
        'app',
        'resources',
        'win32',
        'code_70x70.png',
      );
      try {
        if (fs.existsSync(bundledPng) && fs.statSync(bundledPng).isFile()) {
          const buf = fs.readFileSync(bundledPng);
          const dataUrl = `data:image/png;base64,${buf.toString('base64')}`;
          iconCache.set(cacheKey, dataUrl);
          return dataUrl;
        }
      } catch {
        // Fall through to Electron getFileIcon
      }

      try {
        const { app } = await import('electron');
        if (!app || typeof app.getFileIcon !== 'function') {
          iconCache.set(cacheKey, null);
          return null;
        }
        const image = await app.getFileIcon(executablePath, { size: 'normal' });
        const dataUrl = image && !image.isEmpty() ? image.toDataURL() : null;
        iconCache.set(cacheKey, dataUrl);
        return dataUrl;
      } catch {
        iconCache.set(cacheKey, null);
        return null;
      }
    },

    async pickExecutable(): Promise<PickExecutableResult> {
      const { dialog } = await import('electron');
      const win = getWindow();
      const options = {
        properties: ['openFile'] as Array<'openFile'>,
        filters: [{ name: 'Ứng dụng Windows (.exe)', extensions: ['exe'] }],
      };

      const result = win
        ? await dialog.showOpenDialog(win, options)
        : await dialog.showOpenDialog(options);

      if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true, path: null, suggestedName: null };
      }

      const chosen = result.filePaths[0];
      return {
        canceled: false,
        path: chosen,
        suggestedName: suggestAppNameFromExecutable(chosen),
      };
    },

    async launch(executablePath: string, args: string[]): Promise<void> {
      if (!isValidWindowsAppExecutable(executablePath)) {
        throw new AppError(
          'UNSAFE_TARGET',
          'Chỉ cho phép mở bằng file ứng dụng hợp lệ (.exe)',
        );
      }

      if (!isExistingExecutableOrAlias(executablePath)) {
        throw new AppError(
          'PATH_MISSING',
          'Không tìm thấy file thực thi của ứng dụng trên máy tính',
        );
      }

      if (mockOs) {
        return;
      }

      await new Promise<void>((resolve, reject) => {
        const child = spawn(executablePath, args, {
          detached: true,
          stdio: 'ignore',
          shell: false,
          windowsHide: false,
        });

        let settled = false;
        child.once('error', () => {
          if (!settled) {
            settled = true;
            reject(
              new AppError(
                'OPEN_FAILED',
                'Không thể khởi chạy ứng dụng đã chọn với mục tiêu này',
              ),
            );
          }
        });

        child.once('spawn', () => {
          if (!settled) {
            settled = true;
            child.unref();
            resolve();
          }
        });
      });
    },
  };
}
