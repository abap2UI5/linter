import { defineRule } from '../rule.mjs';
import { clientCalls, namedArgMarks, parenRegion } from '../abap.mjs';

function check({ src, code, report }) {

  /* A nested display that leaves the anchor's other content in place.
   *
   * Opt-in and without a fix since 2027-01, because the rule was wrong: it
   * was written after a sentence of the interface's ABAP Doc ("without it
   * every call adds one more fragment") that the frontend never followed and
   * upstream has corrected. A display tears the slot down before it inserts
   * (Slots.action in the abap2UI5 frontend, NestViewDestroy in 1.136), and
   * destroying a view takes it out of its parent - so nothing stacks.
   * The fix did damage: `removeAllContent` on a Page takes the page's own
   * controls away, on the first display already. What is left to say is true
   * and rarely a defect: a placeholder in the anchor stays. */
  for (const m of clientCalls(code, (method) => method === 'nest_view_display' || method === 'nest2_view_display')) {
    const open = m.index + m[0].length - 1;
    const { body } = parenRegion(src, open);
    if (body === undefined) continue;
    const marks = namedArgMarks(body);
    if (marks.some((a) => a.name === 'method_destroy')) continue;
    const literal = marks.find((a) => a.name === 'method_insert')?.value.match(/^([`'])(\w+)\1$/);
    report({ member: m[1].toLowerCase(), value: literal?.[2], offset: m.index });
  }
}

export default defineRule({
  id: 'nest-view-without-destroy',
  severity: 'hint',
  category: 'lifecycle',
  scope: 'app',
  optIn: true,
  message: (f) => `client->${f.member}( ) passes no method_destroy — the previous nested view is replaced all the same, but whatever else the anchor holds, a placeholder for example, stays beside the new one`,
  check,
});
