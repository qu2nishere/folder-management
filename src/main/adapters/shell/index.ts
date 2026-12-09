import { isAllowedHttpUrl, isBlockedExecutablePath } from '@shared/constants';
import type { ResourceType } from '@shared/types';
import { AppError } from '@main/security';

export interface ShellAdapter {
  openLocalPath(targetPath: string, type: Exclude<ResourceType, 'URL'>): Promise<void>;
  revealInFolder(targetPath: string): Promise<void>;
  openExternalUrl(url: string): Promise<void>;
}

export interface ElectronShellLike {
  openPath(path: string): Promise<string>;
  showItemInFolder(fullPath: string): void;
  openExternal(url: string): Promise<void>;
}

export function createSafeShellAdapter(shellImpl: ElectronShellLike): ShellAdapter {
  return {
    async openLocalPath(
      targetPath: string,
      type: Exclude<ResourceType, 'URL'>,
    ): Promise<void> {
      if ((type === 'FILE' || type === 'WORKSPACE') && isBlockedExecutablePath(targetPath)) {
        throw new AppError(
          'UNSAFE_TARGET',
          'Không cho phép mở trực tiếp file thực thi hoặc script nguy hiểm',
        );
      }

      const errorMessage = await shellImpl.openPath(targetPath);
      if (errorMessage) {
        throw new AppError(
          'OPEN_FAILED',
          'Không thể mở tài nguyên bằng ứng dụng hệ thống',
        );
      }
    },

    async revealInFolder(targetPath: string): Promise<void> {
      shellImpl.showItemInFolder(targetPath);
    },

    async openExternalUrl(url: string): Promise<void> {
      if (!isAllowedHttpUrl(url)) {
        throw new AppError(
          'UNSAFE_TARGET',
          'Chỉ cho phép mở URL với giao thức http:// hoặc https://',
        );
      }
      await shellImpl.openExternal(url);
    },
  };
}

export function createElectronShellAdapter(): ShellAdapter {
  if (process.env.PROJECT_HUB_E2E_MOCK_OS === '1') {
    return createSafeShellAdapter({
      async openPath() {
        return '';
      },
      showItemInFolder() {
        // No-op in CI E2E mock mode after all security/availability checks pass
      },
      async openExternal() {
        // No-op in CI E2E mock mode after URL validation passes
      },
    });
  }

  return createSafeShellAdapter({
    async openPath(targetPath: string) {
      const { shell } = await import('electron');
      return shell.openPath(targetPath);
    },
    showItemInFolder(targetPath: string) {
      // Dynamic import isn't synchronous; use require for electron in CJS bundle
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { shell } = require('electron') as typeof import('electron');
      shell.showItemInFolder(targetPath);
    },
    async openExternal(url: string) {
      const { shell } = await import('electron');
      await shell.openExternal(url);
    },
  });
}
