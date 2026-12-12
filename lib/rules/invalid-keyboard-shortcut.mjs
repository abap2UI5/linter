import { defineRule } from '../rule.mjs';
import { BUNDLED_SETS } from '../closed-sets.mjs';

function check({ action, args, report, sets = BUNDLED_SETS }) {
  const { shortcutAliases: SHORTCUT_ALIASES, shortcutModifiers: SHORTCUT_MODIFIERS } = sets;
  /* KEYBOARD_SHORTCUT: a combo that names no non-modifier key is logged
   * and never registered — `Ctrl+Shift` binds nothing. The scope (t_arg@2)
   * is a slot key or a declared control id; anything else makes the
   * registration permanently ineligible, silently. And the EVENT (t_arg@1)
   * is a backend event like any client->_event( ) one — collected for the
   * handler check below. */
  if (action !== 'keyboard_shortcut') return;
  const combo = args[0];
  if (combo && combo.value !== null) {
    const parts = String(combo.value).split('+')
      .map((p) => { const t = p.trim().toLowerCase(); return SHORTCUT_ALIASES[t] ?? t; })
      .filter((p) => p !== '');
    if (!parts.some((p) => !SHORTCUT_MODIFIERS.includes(p))) {
      report({ member: 'combo', value: String(combo.value).slice(0, 40), offset: combo.offset });
    }
  }
}

export default defineRule({
  id: 'invalid-keyboard-shortcut',
  severity: 'error',
  category: 'frontend-wires',
  scope: 'wire',
  message: (f) => `the combo '${f.value}' names no non-modifier key — the shortcut is logged and never registered`,
  check,
});
