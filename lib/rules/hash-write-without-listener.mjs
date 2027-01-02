import { defineRule } from '../rule.mjs';
import { hashModes } from '../hash-modes.mjs';
import { factsOf } from '../guide-rules.mjs';

/* `client->hash_set( )` / `hash_replace( )` - or the cs_event constant of
 * either in a follow_up_action( ) - in a class that never registers
 * `cs_event-hash_attach_changed`: the app does not own the hash, so the
 * frontend writes NOTHING and says so only in its log (z2ui5_if_client,
 * hash_set: "Without one, and under hash_routing - where the hash is the
 * router's - nothing is written"). The URL stays as it was, Back has no step
 * to take, and no roundtrip fails.
 *
 * Judged only where the class is the whole story: one that inherits (the
 * base class may register the listener) or hands its client to another
 * object (that object may) is not judged. */
function check({ src, code, report }) {
  const modes = hashModes(src, code);
  if (!modes.writes.length || modes.listener.length) return;
  if (factsOf(src)?.superclass) return;
  if (/[(=]\s*(?:me->)?client\s*(?=\)|\s|$)/im.test(code)) return;
  report({ offset: modes.writes[0], kind: modes.routing.length ? 'routing' : 'none' });
}

export default defineRule({
  id: 'hash-write-without-listener',
  severity: 'warning',
  category: 'frontend-wires',
  scope: 'app',
  message: (f) => (f.kind === 'routing'
    ? 'the class writes the URL hash under hash_routing, where the hash is the router\'s — the frontend writes nothing and only logs it; drop the write, or own the hash with cs_event-hash_attach_changed instead of hash_routing'
    : 'the class writes the URL hash but never registers cs_event-hash_attach_changed — an app that does not own the hash has nothing written, with a frontend log line as the only trace; register the listener first (the same roundtrip is fine)'),
  check,
});
