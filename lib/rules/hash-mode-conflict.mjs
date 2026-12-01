import { defineRule } from '../rule.mjs';
import { hashModes } from '../hash-modes.mjs';

/* hash_routing, hash_attach_changed and the app-state hash are mutually
 * exclusive: "each claims the whole app hash" (z2ui5_if_client,
 * app_state_set_active). A class that switches on two of them gets one
 * outcome the router derives from all of them together - which is never
 * both. Reported once, at the first use of the mode named second in the
 * source. `app_state_set_active( abap_false )` switches a mode off and is
 * not a claim. Which of two claims runs is a runtime matter where they sit
 * in different branches, hence a warning. */
const NAME = { routing: 'hash_routing', listener: 'hash_attach_changed', appState: 'app_state_set_active' };

function check({ src, code, report }) {
  const modes = hashModes(src, code);
  const used = Object.keys(NAME).filter((k) => modes[k].length).sort((a, b) => modes[a][0] - modes[b][0]);
  if (used.length < 2) return;
  report({ value: used.map((k) => NAME[k]).join(' and '), offset: modes[used[1]][0] });
}

export default defineRule({
  id: 'hash-mode-conflict',
  severity: 'warning',
  category: 'frontend-wires',
  scope: 'app',
  message: (f) => `the class switches on ${f.value} — they are mutually exclusive, each claims the whole app hash; keep the one the app is built around`,
  check,
});
