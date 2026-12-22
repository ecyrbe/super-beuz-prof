export type KeyAction =
  | 'left'
  | 'right'
  | 'jump'
  | 'down'
  | 'run'
  | 'shoot'
  | 'interact'
  | 'pause';

export const KEY_ACTIONS: readonly KeyAction[] = [
  'left',
  'right',
  'jump',
  'down',
  'run',
  'shoot',
  'interact',
  'pause',
];

export interface KeyBinding {
  keyCode: number;
  label: string;
}

export type KeyBindings = Partial<Record<KeyAction, KeyBinding>>;

const K = {
  BACKSPACE: 8,
  TAB: 9,
  ENTER: 13,
  SHIFT: 16,
  CTRL: 17,
  ALT: 18,
  PAUSE: 19,
  CAPS: 20,
  ESC: 27,
  SPACE: 32,
  PAGE_UP: 33,
  PAGE_DOWN: 34,
  END: 35,
  HOME: 36,
  LEFT: 37,
  UP: 38,
  RIGHT: 39,
  DOWN: 40,
  INSERT: 45,
  DELETE: 46,
  A: 65,
  D: 68,
  E: 69,
  P: 80,
  Q: 81,
  S: 83,
  W: 87,
  X: 88,
  Z: 90,
} as const;

export const DEFAULT_ACTION_KEY_CODES: Readonly<Record<KeyAction, readonly number[]>> = {
  left: [K.LEFT, K.A, K.Q],
  right: [K.RIGHT, K.D],
  jump: [K.SPACE, K.UP, K.W, K.Z],
  down: [K.DOWN, K.S],
  run: [K.SHIFT],
  shoot: [K.X],
  interact: [K.E],
  pause: [K.P],
};

export const RESERVED_KEY_CODE = K.ESC;

const KEY_LABELS: Readonly<Record<number, string>> = {
  [K.BACKSPACE]: 'Retour',
  [K.TAB]: 'Tab',
  [K.ENTER]: 'Entrée',
  [K.SHIFT]: 'Maj',
  [K.CTRL]: 'Ctrl',
  [K.ALT]: 'Alt',
  [K.PAUSE]: 'Pause',
  [K.CAPS]: 'Verr. maj',
  [K.ESC]: 'Échap',
  [K.SPACE]: 'Espace',
  [K.PAGE_UP]: 'Page ↑',
  [K.PAGE_DOWN]: 'Page ↓',
  [K.END]: 'Fin',
  [K.HOME]: 'Début',
  [K.LEFT]: '←',
  [K.UP]: '↑',
  [K.RIGHT]: '→',
  [K.DOWN]: '↓',
  [K.INSERT]: 'Inser',
  [K.DELETE]: 'Suppr',
  186: ';',
  187: '=',
  188: ',',
  189: '-',
  190: '.',
  191: '/',
  192: '²',
  219: '[',
  220: '\\',
  221: ']',
  222: '^',
};

function formatKeyCode(keyCode: number): string {
  if (KEY_LABELS[keyCode]) return KEY_LABELS[keyCode];
  if (keyCode >= 65 && keyCode <= 90) return String.fromCharCode(keyCode);
  if (keyCode >= 48 && keyCode <= 57) return String.fromCharCode(keyCode);
  if (keyCode >= 96 && keyCode <= 105) return `Num ${keyCode - 96}`;
  if (keyCode >= 112 && keyCode <= 123) return `F${keyCode - 111}`;
  return `Touche ${keyCode}`;
}

export function keyLabel(keyCode: number): string {
  return formatKeyCode(keyCode);
}

export function labelForKeyboardEvent(
  event: Pick<KeyboardEvent, 'key' | 'keyCode' | 'code'>,
): string {
  if (event.key === ' ') return 'Espace';
  if (event.key === 'ArrowLeft') return '←';
  if (event.key === 'ArrowUp') return '↑';
  if (event.key === 'ArrowRight') return '→';
  if (event.key === 'ArrowDown') return '↓';
  if (event.key === 'Shift') return 'Maj';
  if (event.key === 'Control') return 'Ctrl';
  if (event.key === 'Alt') return 'Alt';
  if (event.key === 'Escape') return 'Échap';
  if (event.key === 'Enter') return 'Entrée';
  if (event.key === 'Backspace') return 'Retour';
  if (event.key === 'Tab') return 'Tab';
  if (event.key === 'CapsLock') return 'Verr. maj';
  if (event.key.length === 1) return event.key.toUpperCase();
  if (/^F\d{1,2}$/.test(event.key)) return event.key;
  return keyLabel(event.keyCode);
}

export function actionKeyCodes(
  action: KeyAction,
  bindings: KeyBindings | undefined,
): number[] {
  const custom = bindings?.[action];
  if (custom) return [custom.keyCode];
  return [...DEFAULT_ACTION_KEY_CODES[action]];
}

export function defaultBindingLabel(action: KeyAction): string {
  return DEFAULT_ACTION_KEY_CODES[action].map(keyLabel).join(' / ');
}

export function bindingDisplayLabel(
  action: KeyAction,
  bindings: KeyBindings | undefined,
): string {
  return bindings?.[action]?.label ?? defaultBindingLabel(action);
}

export function bindingSummaryLabel(
  action: KeyAction,
  bindings: KeyBindings | undefined,
): string {
  const custom = bindings?.[action];
  return custom ? custom.label : keyLabel(DEFAULT_ACTION_KEY_CODES[action][0]);
}

export function findKeyConflict(
  action: KeyAction,
  keyCode: number,
  bindings: KeyBindings | undefined,
): KeyAction | null {
  for (const other of KEY_ACTIONS) {
    if (other === action) continue;
    if (actionKeyCodes(other, bindings).includes(keyCode)) return other;
  }
  return null;
}

export function sanitizeKeyBindings(raw: unknown): KeyBindings {
  const out: KeyBindings = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  const record = raw as Record<string, unknown>;
  for (const action of KEY_ACTIONS) {
    const value = record[action];
    if (typeof value !== 'object' || value === null || Array.isArray(value)) continue;
    const binding = value as Record<string, unknown>;
    const keyCode =
      typeof binding.keyCode === 'number' && Number.isFinite(binding.keyCode)
        ? Math.floor(binding.keyCode)
        : Number.NaN;
    if (!Number.isInteger(keyCode) || keyCode < 1 || keyCode > 255) continue;
    if (keyCode === RESERVED_KEY_CODE) continue;
    const label =
      typeof binding.label === 'string' ? binding.label.trim().slice(0, 24) : '';
    out[action] = { keyCode, label: label || keyLabel(keyCode) };
  }
  return out;
}
