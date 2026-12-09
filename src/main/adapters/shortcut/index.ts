export interface GlobalShortcutAdapter {
  register(accelerator: string, onTrigger: () => void): boolean;
  unregister(accelerator: string): void;
  unregisterAll(): void;
}

export function createNoopShortcutAdapter(): GlobalShortcutAdapter {
  const active = new Set<string>();
  return {
    register(accelerator: string) {
      active.add(accelerator);
      return true;
    },
    unregister(accelerator: string) {
      active.delete(accelerator);
    },
    unregisterAll() {
      active.clear();
    },
  };
}

export function createElectronShortcutAdapter(): GlobalShortcutAdapter {
  if (process.env.PROJECT_HUB_E2E_MOCK_OS === '1') {
    return createNoopShortcutAdapter();
  }

  return {
    register(accelerator: string, onTrigger: () => void): boolean {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { globalShortcut } = require('electron') as typeof import('electron');
        return globalShortcut.register(accelerator, onTrigger);
      } catch {
        return false;
      }
    },
    unregister(accelerator: string): void {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { globalShortcut } = require('electron') as typeof import('electron');
        globalShortcut.unregister(accelerator);
      } catch {
        // Ignore teardown error
      }
    },
    unregisterAll(): void {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const { globalShortcut } = require('electron') as typeof import('electron');
        globalShortcut.unregisterAll();
      } catch {
        // Ignore teardown error
      }
    },
  };
}
