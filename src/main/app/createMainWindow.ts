import path from 'node:path';
import { BrowserWindow } from 'electron';
import { applyWindowSecurityGuards, type TrustedSenderConfig } from '@main/security';

export interface CreateMainWindowOptions {
  preloadPath: string;
  senderConfig: TrustedSenderConfig;
}

export function createMainWindow(options: CreateMainWindowOptions): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 640,
    title: 'Project Hub',
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      preload: options.preloadPath,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
      spellcheck: false,
    },
  });

  applyWindowSecurityGuards(win, options.senderConfig);

  if (options.senderConfig.devServerUrl) {
    void win.loadURL(options.senderConfig.devServerUrl);
  } else {
    void win.loadFile(path.join(options.senderConfig.rendererDistDir, 'index.html'));
  }

  return win;
}
