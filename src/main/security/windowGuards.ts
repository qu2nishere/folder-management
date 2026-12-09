import type { BrowserWindow } from 'electron';
import { isTrustedSenderUrl, type TrustedSenderConfig } from './sender';

export function applyWindowSecurityGuards(
  window: BrowserWindow,
  config: TrustedSenderConfig,
): void {
  const { webContents } = window;

  webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  webContents.on('will-navigate', (event, targetUrl) => {
    if (!isTrustedSenderUrl(targetUrl, config)) {
      event.preventDefault();
    }
  });

  webContents.on('will-redirect', (event, targetUrl) => {
    if (!isTrustedSenderUrl(targetUrl, config)) {
      event.preventDefault();
    }
  });
}
