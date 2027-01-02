import { defineRule } from '../rule.mjs';
import { MESSAGE_BOX_ICON_BACK_IN, MESSAGE_BOX_REMOVED, MESSAGE_OPTIONS_REMOVED_IN, MESSAGE_TOAST_REMOVED } from '../abap-helpers.mjs';
import { compareRelease } from '../abap2ui5-usage.mjs';
import { namedArgMarks, parenRegion } from '../abap.mjs';
import { installedRelease } from '../deprecations.mjs';

function check({ code, src, abap2ui5, report }) {
  /* A parameter `message_box_display( )` / `message_toast_display( )` no
   * longer has. abap2UI5#2748 (2026-09-13) took the pure UI5 options off both
   * signatures - they travel as the option object of the CONTROL_GLOBAL wire
   * now (`MESSAGE_BOX` / `MESSAGE_TOAST`, last t_arg) - so a call naming one
   * does not compile on a current pin, and a systemless pipeline sees that
   * only when somebody imports the transport: the same silence
   * get-viewname-removed covers, one method over. No fix: the value has to
   * move into a different call.
   *
   * Judged on the configured release: one older than the removal still has
   * all of them, and only the releases in between lack the box's `icon`,
   * which came back. Unset means abap2UI5's main. */
  const installed = installedRelease(abap2ui5);
  if (installed && compareRelease(installed, MESSAGE_OPTIONS_REMOVED_IN) < 0) return;
  const boxGone = installed && compareRelease(installed, MESSAGE_BOX_ICON_BACK_IN) < 0
    ? [...MESSAGE_BOX_REMOVED, 'icon'] : MESSAGE_BOX_REMOVED;
  for (const m of code.matchAll(/client->(message_(box|toast)_display)\s*\(/gi)) {
    const { body } = parenRegion(src, m.index + m[0].length - 1);
    if (body === undefined) continue;
    const gone = m[2].toLowerCase() === 'box' ? boxGone : MESSAGE_TOAST_REMOVED;
    for (const arg of namedArgMarks(body)) {
      if (!gone.includes(arg.name)) continue;
      report({ member: arg.name, value: m[1].toLowerCase(), offset: m.index + m[0].length + arg.nameStart });
    }
  }
}

export default defineRule({
  id: 'message-box-removed-parameter',
  severity: 'error',
  category: 'lifecycle',
  scope: 'app',
  message: (f) => `${f.value}( ) has no parameter ${f.member} any more (abap2UI5#2748 took the pure UI5 options off both message methods) — the class does not compile; pass it in the option object of the CONTROL_GLOBAL wire instead: t_arg = VALUE #( ( \`${f.value === 'message_box_display' ? 'MESSAGE_BOX' : 'MESSAGE_TOAST'}\` ) ( … ) ( \`{"${f.member}":…}\` ) )`,
  check,
});
