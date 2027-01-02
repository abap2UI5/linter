import { defineRule } from '../rule.mjs';
import { eventDispatchRegions, handledEventSites } from '../abap-helpers.mjs';
import { namedArgMarks, parenRegion } from '../abap.mjs';

function check({ code, declaredRaised, dynamicHandling, frontendRaised, raised, relatedRaised = null, src, report }) {
  /* The inverse: a handler for an event NOTHING raises - a `WHEN \`SAVE_\``
   * against a view that raises `SAVE`, or a branch left behind when the
   * control went. Dead code at best, a typo that ate a feature at worst; a
   * hint like its twin, because it never breaks a view. Judged only when the
   * two sets are both KNOWABLE: every handled name is a literal (the caution
   * above), every raise is a literal (a `_event( lv_name )` can raise
   * anything), the class raises at least one event itself (a class whose
   * whole view lives in a helper has nothing to compare against), and the
   * client handle is not handed to another object (`factory( client )` -
   * that object raises on this class's behalf). A raise the class spells in
   * another case is the case-mismatch rule's business, not this one's.
   *
   * A closing box raises too: `message_box_display( )` and
   * `message_toast_display( )` take `onclose`, "a BACKEND event name raised
   * when the box closes" (z2ui5_if_client), and the CONTROL_GLOBAL option
   * object of the same two carries it as `"onClose":"NAME"` - a literal in
   * either spelling is a raise, and its handler was reported as dead
   * (samples apps 381, 502, 512).
   *
   * So does a client call that declares its event: `timer_set( event = … )`
   * raises it on every tick. One that names its event by a variable makes
   * the raised set unknowable, like a non-literal `_event( )`.
   *
   * The `event =` of a client method abap2UI5 removed (`declaredRaised.
   * removed`) counts as raised as well: the class was written for a release
   * on which that call raised it, `removed-api` reports the call, and "dead
   * branch" on top of that would be a second finding about the same
   * migration - and a wrong one on the release the class still runs on. */
  const literalRaise = /^\s*(?:val\s*=\s*)?(?:`[A-Z0-9_]+`|'[A-Z0-9_]+'|\|[A-Z0-9_]+\|)/i;
  const dynamicRaise = [...code.matchAll(/client->_event\s*\(/gi)].some((m) => {
    const { body } = parenRegion(src, m.index + m[0].length - 1);
    return body === undefined || !literalRaise.test(body);
  });
  const handsOver = /[(=]\s*(?:me->)?client\s*(?=\)|\s|$)/im.test(code);
  if (!dynamicHandling && !dynamicRaise && !declaredRaised.dynamic && !handsOver && raised.size) {
    const raisedNames = new Set([...raised.keys(), ...frontendRaised.map((r) => String(r.name).toUpperCase())]);
    /* a raise elsewhere in the family - the base class's view, a subclass,
     * the view helper that builds this app's screen (relatedEvents( )) */
    for (const n of relatedRaised ?? []) raisedNames.add(n);
    for (const e of [...declaredRaised.events, ...declaredRaised.removed]) raisedNames.add(e.name);
    for (const m of code.matchAll(/client->message_(?:box|toast)_display\s*\(/gi)) {
      const { body } = parenRegion(src, m.index + m[0].length - 1);
      const onclose = namedArgMarks(body ?? '').find((a) => a.name === 'onclose')?.value.match(/^[`'|]([A-Z0-9_]+)[`'|]$/i);
      if (onclose) raisedNames.add(onclose[1].toUpperCase());
    }
    for (const m of src.matchAll(/"onClose"\s*:\s*"(\w+)"/g)) raisedNames.add(m[1].toUpperCase());
    const done = new Set();
    const dispatch = eventDispatchRegions(src);
    for (const h of handledEventSites(src)) {
      /* a WHEN names an event only in a CASE over the event - and only a
       * CASE's WHEN: `SWITCH #( range WHEN \`Phone\` THEN … )` inside a
       * handler is an expression over something else */
      if (h.when && (!dispatch.some((c) => c.owns(h.offset)) || h.then)) continue;
      const key = h.name.toUpperCase();
      if (raisedNames.has(key) || done.has(key)) continue;
      done.add(key);
      report({ value: h.name, offset: h.offset });
    }
  }
}

export default defineRule({
  id: 'handler-without-event',
  severity: 'hint',
  category: 'frontend-wires',
  scope: 'app',
  message: (f) => `the handler for ${f.value} waits for an event nothing in this class raises — a typo in one of the two names, or a dead branch`,
  check,
});
