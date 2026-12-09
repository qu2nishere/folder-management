import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { IpcMainInvokeEvent } from 'electron';

export interface TrustedSenderConfig {
  rendererDistDir: string;
  devServerUrl?: string;
}

export function isTrustedSenderUrl(
  senderUrl: string | undefined | null,
  config: TrustedSenderConfig,
): boolean {
  if (!senderUrl) return false;

  let parsed: URL;
  try {
    parsed = new URL(senderUrl);
  } catch {
    return false;
  }

  if (config.devServerUrl) {
    try {
      const allowedDev = new URL(config.devServerUrl);
      if (parsed.origin === allowedDev.origin) {
        return true;
      }
    } catch {
      // Ignore malformed dev URL
    }
  }

  if (parsed.protocol === 'file:') {
    const expectedDirUrl = pathToFileURL(path.resolve(config.rendererDistDir) + path.sep).href;
    const normalizedSender = parsed.href.toLowerCase();
    const normalizedExpected = expectedDirUrl.toLowerCase();
    return normalizedSender.startsWith(normalizedExpected);
  }

  return false;
}

export function assertTrustedSender(
  event: IpcMainInvokeEvent,
  config: TrustedSenderConfig,
): boolean {
  const frameUrl = event.senderFrame?.url ?? event.sender.getURL();
  return isTrustedSenderUrl(frameUrl, config);
}
