export const ALLOWED_URL_PROTOCOLS = ['http:', 'https:'] as const;

export const MAX_WORKSPACE_BATCH_OPEN = 15;

export const BLOCKED_EXECUTABLE_EXTENSIONS = [
  '.exe',
  '.bat',
  '.cmd',
  '.com',
  '.msi',
  '.msp',
  '.ps1',
  '.psm1',
  '.vbs',
  '.vbe',
  '.js',
  '.jse',
  '.wsf',
  '.wsh',
  '.scr',
  '.pif',
  '.lnk',
  '.reg',
  '.hta',
  '.cpl',
  '.msc',
  '.jar',
] as const;

export const PROJECT_COLORS = [
  '#2563eb', // Blue
  '#0d9488', // Teal
  '#16a34a', // Green
  '#d97706', // Amber
  '#dc2626', // Red
  '#7c3aed', // Violet
  '#db2777', // Pink
  '#475569', // Slate
] as const;

export function isAllowedHttpUrl(rawTarget: string): boolean {
  const trimmed = rawTarget.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (ALLOWED_URL_PROTOCOLS as readonly string[]).includes(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export function getFileExtensionLower(targetPath: string): string {
  const trimmed = targetPath.trim().replace(/[\\/]+$/, '');
  const lastSlash = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
  const basename = lastSlash >= 0 ? trimmed.slice(lastSlash + 1) : trimmed;
  const dotIndex = basename.lastIndexOf('.');
  if (dotIndex <= 0) return '';
  return basename.slice(dotIndex).toLowerCase();
}

export function isBlockedExecutablePath(targetPath: string): boolean {
  const ext = getFileExtensionLower(targetPath);
  if (!ext) return false;
  return (BLOCKED_EXECUTABLE_EXTENSIONS as readonly string[]).includes(ext);
}
