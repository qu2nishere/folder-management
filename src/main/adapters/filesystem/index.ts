import fs from 'node:fs';
import { constants as fsConstants } from 'node:fs';
import type { BrowserWindow } from 'electron';
import type { PickPathResult } from '@shared/contracts';
import type { PickResourceInput } from '@shared/schemas';
import type { ResourceAvailability, ResourceType } from '@shared/types';

export {
  computeRelativePathIfInside,
  resolveStoredResourceTarget,
} from './relativePath';

export type ExpectedPathKind = 'folder' | 'file' | 'any';

export interface FilesystemAdapter {
  checkPath(targetPath: string, expectedKind: ExpectedPathKind): Promise<ResourceAvailability>;
  pickPath(input: PickResourceInput): Promise<PickPathResult>;
}

export function expectedKindForResourceType(
  type: Exclude<ResourceType, 'URL'>,
): ExpectedPathKind {
  if (type === 'FOLDER' || type === 'GIT_LOCAL') return 'folder';
  if (type === 'FILE' || type === 'WORKSPACE') return 'file';
  return 'any';
}

export function mapFsErrorToAvailability(error: unknown): ResourceAvailability {
  const code = (error as NodeJS.ErrnoException | null)?.code;
  if (code === 'ENOENT' || code === 'ENOTDIR' || code === 'ENODEV') {
    return 'MISSING';
  }
  if (code === 'EACCES' || code === 'EPERM' || code === 'EBUSY') {
    return 'INACCESSIBLE';
  }
  return 'UNKNOWN';
}

export async function checkLocalPathAvailability(
  targetPath: string,
  expectedKind: ExpectedPathKind = 'any',
): Promise<ResourceAvailability> {
  const trimmed = targetPath.trim();
  if (!trimmed) return 'MISSING';

  try {
    const stats = await fs.promises.stat(trimmed);
    if (expectedKind === 'folder' && !stats.isDirectory()) {
      return 'MISSING';
    }
    if (expectedKind === 'file' && !stats.isFile()) {
      return 'MISSING';
    }
    await fs.promises.access(trimmed, fsConstants.R_OK);
    return 'AVAILABLE';
  } catch (error) {
    return mapFsErrorToAvailability(error);
  }
}

export function createElectronFilesystemAdapter(
  getWindow: () => BrowserWindow | null,
): FilesystemAdapter {
  return {
    checkPath: checkLocalPathAvailability,
    async pickPath(input: PickResourceInput): Promise<PickPathResult> {
      const { dialog } = await import('electron');
      const win = getWindow();
      const properties: Array<'openFile' | 'openDirectory'> =
        input.mode === 'folder' ? ['openDirectory'] : ['openFile'];

      const dialogOptions = {
        properties,
        defaultPath: input.defaultPath || undefined,
      };

      const result = win
        ? await dialog.showOpenDialog(win, dialogOptions)
        : await dialog.showOpenDialog(dialogOptions);

      if (result.canceled || result.filePaths.length === 0) {
        return { canceled: true, path: null };
      }

      return { canceled: false, path: result.filePaths[0] };
    },
  };
}
