/*
 * hash-modes — what a class does with the app's URL hash, read once for the
 * two rules that judge it (hash-write-without-listener, hash-mode-conflict).
 *
 * The framework knows three ways to claim the app hash, and each claims the
 * WHOLE of it (z2ui5_if_client, app_state_set_active): `hash_routing`
 * (the router's), `hash_attach_changed` (the app's own, with a listener) and
 * the app-state hash. A write - hash_set( ) / hash_replace( ), or the
 * cs_event constant of either handed to follow_up_action( ) - needs the
 * second: without a listener, and under hash_routing, the frontend writes
 * nothing and says so in its log only.
 *
 * Each entry is the offsets where the class spells it: the client method, the
 * `cs_event-…` constant, or the constant's VALUE as a literal. `code` has
 * literals blanked (where a call is), `src` has them (what a literal says).
 */
const all = (text, re) => [...text.matchAll(re)].map((m) => m.index);
const literal = (name) => new RegExp(`[\`']${name}[\`']`, 'g');

export function hashModes(src, code) {
  const sorted = (...lists) => lists.flat().sort((a, b) => a - b);
  /* app_state_set_active( abap_false ) switches the tracking OFF */
  const stateCalls = [...code.matchAll(/client->app_state_set_active\s*\(([^)]*)\)/gi)]
    .filter((m) => !/\babap_false\b|\bspace\b/i.test(m[1])).map((m) => m.index);
  return {
    writes: sorted(
      all(code, /client->hash_(?:set|replace)\s*\(/gi),
      all(code, /\bcs_event-hash_(?:set|replace)\b/gi),
      all(src, literal('(?:SET_PUSH_STATE|HASH_REPLACE)')),
    ),
    listener: sorted(all(code, /\bcs_event-hash_attach_changed\b/gi), all(src, literal('HASH_ATTACH_CHANGED'))),
    routing: sorted(all(code, /\bcs_event-hash_routing\b/gi), all(src, literal('SET_NAV_ROUTING'))),
    appState: sorted(stateCalls, all(code, /\bcs_event-app_state_set_active\b/gi), all(src, literal('SET_APP_STATE_ACTIVE'))),
  };
}
