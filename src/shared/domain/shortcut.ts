export const DEFAULT_GLOBAL_SHORTCUT = 'CommandOrControl+Alt+P';

export const SHORTCUT_PRESETS = [
  'CommandOrControl+Alt+P',
  'CommandOrControl+Shift+Space',
  'CommandOrControl+Alt+K',
  'Alt+Shift+P',
] as const;

const MODIFIER_CANONICAL: Record<string, string> = {
  commandorcontrol: 'CommandOrControl',
  cmdorctrl: 'CommandOrControl',
  ctrl: 'CommandOrControl',
  control: 'Control',
  alt: 'Alt',
  option: 'Alt',
  altgr: 'AltGr',
  shift: 'Shift',
  super: 'Super',
  meta: 'Super',
};

const VALID_SPECIAL_KEYS = new Set([
  'Space',
  'Tab',
  'Enter',
  'Return',
  'Escape',
  'Backspace',
  'Delete',
  'Insert',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Up',
  'Down',
  'Left',
  'Right',
  'Plus',
  'Minus',
]);

function normalizeMainKey(token: string): string | null {
  if (/^[a-zA-Z0-9]$/.test(token)) {
    return token.toUpperCase();
  }
  if (/^F([1-9]|1[0-9]|2[0-4])$/i.test(token)) {
    return token.toUpperCase();
  }
  for (const key of VALID_SPECIAL_KEYS) {
    if (key.toLowerCase() === token.toLowerCase()) {
      return key;
    }
  }
  return null;
}

export function validateAccelerator(raw: string): {
  valid: boolean;
  normalized: string;
  message?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      message: 'Phím tắt không được để trống',
    };
  }

  const parts = trimmed
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length < 2) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'Phím tắt toàn cục cần ít nhất 1 phím bổ trợ (Ctrl/Alt/Shift) và 1 phím chính',
    };
  }

  const modifiers: string[] = [];
  let mainKey: string | null = null;

  for (const part of parts) {
    const mod = MODIFIER_CANONICAL[part.toLowerCase()];
    if (mod) {
      if (modifiers.includes(mod)) {
        return {
          valid: false,
          normalized: trimmed,
          message: `Phím bổ trợ "${mod}" bị lặp lại`,
        };
      }
      modifiers.push(mod);
      continue;
    }

    const key = normalizeMainKey(part);
    if (key) {
      if (mainKey) {
        return {
          valid: false,
          normalized: trimmed,
          message: 'Chỉ được chứa một phím chính trong tổ hợp phím tắt',
        };
      }
      mainKey = key;
      continue;
    }

    return {
      valid: false,
      normalized: trimmed,
      message: `Ký tự phím "${part}" không hợp lệ cho phím tắt toàn cục`,
    };
  }

  if (modifiers.length === 0 || !mainKey) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'Phím tắt phải gồm phím bổ trợ (Ctrl/Alt/Shift) và một phím chính',
    };
  }

  return {
    valid: true,
    normalized: [...modifiers, mainKey].join('+'),
  };
}

export function formatAcceleratorForDisplay(accelerator: string): string {
  if (!accelerator) return 'Chưa đặt';
  return accelerator
    .replace(/CommandOrControl/gi, 'Ctrl')
    .replace(/CmdOrCtrl/gi, 'Ctrl');
}
