import path from 'node:path';
import { AppError } from '@main/security';

/**
 * Computes a portable POSIX-slash relative path if `targetPath` lies inside (or equals) `rootPath`.
 * Returns `null` when `targetPath` is outside `rootPath` or on another Windows drive.
 */
export function computeRelativePathIfInside(
  targetPath: string,
  rootPath: string,
): string | null {
  const trimmedTarget = targetPath.trim();
  const trimmedRoot = rootPath.trim();
  if (!trimmedTarget || !trimmedRoot) return null;

  const resolvedRoot = path.resolve(trimmedRoot);
  const resolvedTarget = path.resolve(trimmedTarget);

  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (rel === '') return '.';
  if (rel === '..' || rel.startsWith(`..${path.sep}`) || path.isAbsolute(rel)) {
    return null;
  }

  return rel.split(path.sep).join('/');
}

/**
 * Resolves a stored resource target against `projectRootPath` when `isRelative` is enabled.
 * Rejects path traversal attempts that escape `projectRootPath`.
 */
export function resolveStoredResourceTarget(
  storedTarget: string,
  isRelative: boolean,
  projectRootPath: string | null,
): string | null {
  if (!isRelative) {
    return storedTarget;
  }

  if (!projectRootPath || !projectRootPath.trim()) {
    return null;
  }

  const resolvedRoot = path.resolve(projectRootPath);
  const resolved = path.resolve(resolvedRoot, storedTarget);
  const check = path.relative(resolvedRoot, resolved);

  if (check === '..' || check.startsWith(`..${path.sep}`) || path.isAbsolute(check)) {
    throw new AppError(
      'UNSAFE_TARGET',
      'Đường dẫn tương đối không được phép thoát ra ngoài thư mục gốc của dự án',
    );
  }

  return resolved;
}
