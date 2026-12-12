import { defineRule } from '../rule.mjs';
import { removalOn, removedClause } from '../deprecations.mjs';

function check({ code, report, abap2ui5 }) {
  /* _event_client is obsolete - follow_up_action is the same call, and since
   * it gained a RETURNING parameter it is the same call in the same POSITION
   * too. Both delegate to mo_srv_event->get_event_client( val view t_arg )
   * with the identical arguments; follow_up_action reaches it through
   * `IF result IS SUPPLIED`, which is exactly the view-attribute form
   * `v = client->_event_client( … )` is written in. One method for scheduling
   * a frontend action and wiring one, so the rename is a pure one.
   *
   * The one non-equivalence is in follow_up_action's CASE, which intercepts
   * cs_event-set_nav_routing / set_push_state / set_app_state_active before
   * the expression path: those three are backend-side nav options, not
   * frontend handlers, so a view attribute wired to one of them never worked
   * (the dispatch table has no such name) - the fix does not preserve a
   * behaviour, it removes a wire that was already silent.
   *
   * abap2UI5 removed _event_client in 1.152.0 (the deprecations data): an
   * error from that release on, with the release in the sentence; the
   * warning it always was on an older configured release (`abap2ui5`). */
  for (const m of code.matchAll(/client->(_event_client)\s*\(/gi)) {
    const token = m.index + m[0].indexOf(m[1]);
    const removed = removalOn(abap2ui5, m[1], 'method');
    report({
      member: m[1], offset: m.index,
      ...(removed ? { removedIn: removed.since, severity: 'error' } : { severity: 'warning' }),
      fixes: [{ start: token, end: token + m[1].length, text: 'follow_up_action' }],
    });
  }
}

export default defineRule({
  id: 'obsolete-frontend-event',
  severity: 'error',
  category: 'lifecycle',
  scope: 'app',
  fixable: true,
  message: (f) => `client->${f.member}( ) ${f.removedIn ? `${removedClause(f.removedIn)};` : 'is obsolete —'} use client->follow_up_action( ), which reaches the same get_event_client( ) wherever its result is consumed; one method schedules a frontend action and wires one`,
  check,
});
