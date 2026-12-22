import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ACTION_KEY_CODES,
  KEY_ACTIONS,
  actionKeyCodes,
  bindingDisplayLabel,
  bindingSummaryLabel,
  defaultBindingLabel,
  findKeyConflict,
  keyLabel,
  labelForKeyboardEvent,
  sanitizeKeyBindings,
} from '../src/systems/keyBindings';
import { createDefaultSave, parseSave, updateSettings } from '../src/systems/SaveSystem';

describe('custom keyboard bindings', () => {
  it('provides default key lists for every remappable gameplay action', () => {
    expect(KEY_ACTIONS).toEqual([
      'left',
      'right',
      'jump',
      'down',
      'run',
      'shoot',
      'interact',
      'pause',
    ]);
    expect(actionKeyCodes('left', undefined)).toEqual([37, 65, 81]);
    expect(actionKeyCodes('jump', undefined)).toEqual([32, 38, 87, 90]);
    expect(defaultBindingLabel('jump')).toBe('Espace / ↑ / W / Z');
    expect(bindingSummaryLabel('left', {})).toBe('←');
    expect(keyLabel(32)).toBe('Espace');
    expect(keyLabel(67)).toBe('C');
    expect(keyLabel(112)).toBe('F1');
    expect(keyLabel(250)).toBe('Touche 250');
  });

  it('uses a custom key instead of defaults and reports its label', () => {
    const bindings = { jump: { keyCode: 67, label: 'C' }, pause: { keyCode: 75, label: 'K' } };
    expect(actionKeyCodes('jump', bindings)).toEqual([67]);
    expect(actionKeyCodes('left', bindings)).toEqual(DEFAULT_ACTION_KEY_CODES.left);
    expect(bindingDisplayLabel('jump', bindings)).toBe('C');
    expect(bindingDisplayLabel('right', bindings)).toBe('→ / D');
    expect(bindingSummaryLabel('jump', bindings)).toBe('C');
    expect(bindingSummaryLabel('jump', {})).toBe('Espace');
  });

  it('detects key conflicts against effective defaults and custom bindings', () => {
    expect(findKeyConflict('jump', 88, {})).toBe('shoot');
    expect(findKeyConflict('jump', 67, {})).toBeNull();
    expect(findKeyConflict('jump', 88, { shoot: { keyCode: 75, label: 'K' } })).toBeNull();
    expect(findKeyConflict('jump', 75, { shoot: { keyCode: 75, label: 'K' } })).toBe('shoot');
    expect(findKeyConflict('left', 65, {})).toBeNull();
    expect(findKeyConflict('right', 65, {})).toBe('left');
  });

  it('sanitizes stored key bindings and labels keyboard events', () => {
    expect(sanitizeKeyBindings(null)).toEqual({});
    expect(sanitizeKeyBindings([])).toEqual({});
    expect(
      sanitizeKeyBindings({
        jump: { keyCode: 67, label: '  C  ' },
        shoot: { keyCode: 999, label: 'X' },
        pause: { keyCode: 27, label: 'Échap' },
        run: { keyCode: 16 },
        left: { keyCode: '65', label: 'A' },
        unknown: { keyCode: 67, label: 'C' },
      }),
    ).toEqual({
      jump: { keyCode: 67, label: 'C' },
      run: { keyCode: 16, label: 'Maj' },
    });
    const event = (key: string, keyCode: number) => ({ key, keyCode, code: '' });
    expect(labelForKeyboardEvent(event(' ', 32))).toBe('Espace');
    expect(labelForKeyboardEvent(event('ArrowLeft', 37))).toBe('←');
    expect(labelForKeyboardEvent(event('Shift', 16))).toBe('Maj');
    expect(labelForKeyboardEvent(event('c', 67))).toBe('C');
    expect(labelForKeyboardEvent(event('F3', 114))).toBe('F3');
  });

  it('round-trips custom key bindings through settings and keeps them immutable', () => {
    const base = createDefaultSave();
    expect(base.settings.keyBindings).toEqual({});
    const custom = { jump: { keyCode: 67, label: 'C' } };
    const next = updateSettings(base, { keyBindings: custom });
    expect(next.settings.keyBindings).toEqual(custom);
    expect(base.settings.keyBindings).toEqual({});
    const parsed = parseSave(JSON.stringify({ started: true, settings: { keyBindings: custom } }));
    expect(parsed.settings.keyBindings).toEqual(custom);
    expect(
      parseSave(JSON.stringify({ settings: { keyBindings: { pause: { keyCode: 27, label: 'Échap' } } } }))
        .settings.keyBindings,
    ).toEqual({});
  });
});
