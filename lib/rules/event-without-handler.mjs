import { defineRule } from '../rule.mjs';

/* The events the views raise (`[name, offset]` pairs), then the backend
 * events the KEYBOARD_SHORTCUT and START_TIMER wires raise (`{ name, offset
 * }`). Nothing is judged when the class dispatches events by a name it does
 * not spell out (`dynamicHandling`). */
function check({ handled, raised, frontendRaised, dynamicHandling, report }) {
  if (dynamicHandling) return;
  for (const event of [...raised, ...frontendRaised]) {
    const [name, offset] = Array.isArray(event) ? event : [event.name, event.offset];
    if (!handled.has(name)) {
      report({ value: name, offset });
    }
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
