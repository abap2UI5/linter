import { defineRule } from '../rule.mjs';

/* The events the views raise (`[name, offset]` pairs), then the backend
 * events the KEYBOARD_SHORTCUT and START_TIMER wires raise (`{ name, offset
 * }`), then the ones a client call declares - `timer_set( event = )`. The
 * event of a client method abap2UI5 removed (`declaredRaised.removed`) is
 * not read: that call is `removed-api`'s, and no handler makes it work.
 * Nothing is judged when the class dispatches events by a name it does not
 * spell out (`dynamicHandling`). */
function check({ handled, raised, frontendRaised, declaredRaised, dynamicHandling, report }) {
  if (dynamicHandling) return;
  /* a declared event a view or a wire raises too is reported once, there */
  const seen = new Set();
  const declared = new Set(declaredRaised.events);
  for (const event of [...raised, ...frontendRaised, ...declaredRaised.events]) {
    const [name, offset] = Array.isArray(event) ? event : [event.name, event.offset];
    if (!handled.has(name) && !(declared.has(event) && seen.has(name))) {
      report({ value: name, offset });
    }
    seen.add(name);
  }
}

export default defineRule({
  id: 'event-without-handler',
  severity: 'hint',
  category: 'frontend-wires',
  scope: 'app',
  message: (f) => `event ${f.value} is raised but never handled — dead control, unless the roundtrip alone is intended`,
  check,
});
