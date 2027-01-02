import { defineRule } from '../rule.mjs';
import { clientCalls } from '../abap.mjs';
import { caseMatch } from '../suggest.mjs';
import { chainComplete, knownControl, widensAggregation } from '../ui5-meta.mjs';
import { aggregationOfMutator, mutatorVerdict, nestedDisplays, takesView } from '../nested-view.mjs';

function check({ src, code, viewIds, anchors, data, report }) {
  /* A nested view that never arrives. displayNestedView catches every miss -
   * no anchor of that id, no such insert method, an insert the aggregation
   * refuses - logs it and destroys the nested view: the roundtrip succeeds
   * and the screen does not change.
   *
   * The id is judged under the trust condition of the other id rules (every
   * id of the class is a literal) and only in a class that displays the MAIN
   * view itself: a sub-app nesting into the view of its host names an id of
   * ANOTHER class. The two methods are judged against the control the class's
   * own views give that id; where two views give it to different controls,
   * only what is wrong for each of them is reported. */
  const ownsMain = !clientCalls(code, (method) => method === 'view_display').next().done;
  for (const call of nestedDisplays({ src, code })) {
    const { id, method_insert: insert, method_destroy: destroy } = call.args;
    if (!id) continue;
    if (viewIds && ownsMain && !viewIds.has(id.text)) {
      const suggestion = caseMatch(id.text, viewIds);
      report({
        shape: 'id', member: call.method, value: id.text, allowed: [...viewIds].sort(), offset: id.start,
        ...(suggestion ? { written: id.text, suggestion, fixes: [{ start: id.start, end: id.end, text: suggestion }] } : {}),
      });
      continue;
    }
    const controls = [...new Set((anchors?.[id.text] ?? []).map((a) => a.control))];
    if (!data || !controls.length || !controls.every((c) => knownControl(data, c) && chainComplete(data, c))) continue;
    for (const [shape, arg] of [['insert', insert], ['destroy', destroy]]) {
      if (!arg) continue;
      const verdicts = controls.map((c) => mutatorVerdict(data, c, arg.text));
      if (verdicts.every(Boolean)) {
        const suggestion = verdicts.every((v) => v.suggestion === verdicts[0].suggestion) ? verdicts[0].suggestion : null;
        report({
          shape, control: controls[0], member: arg.text, value: id.text, offset: arg.start,
          ...(suggestion ? { written: arg.text, suggestion, fixes: [{ start: arg.start, end: arg.end, text: suggestion }] } : {}),
        });
        continue;
      }
      if (shape !== 'insert') continue;
      const aggs = controls.map((c) => !widensAggregation(data, c) && aggregationOfMutator(data, c, arg.text));
      if (aggs.every((a) => a && takesView(data, a.decl) === false)) {
        report({ shape: 'refused', control: controls[0], member: arg.text, value: id.text, expected: aggs[0].decl.type, offset: arg.start });
      }
    }
  }
}

export default defineRule({
  id: 'nest-view-target',
  severity: 'error',
  category: 'frontend-wires',
  scope: 'app',
  fixable: true,
  message: (f) => {
    const hint = f.suggestion ? ` — did you mean ${f.suggestion}?` : '';
    if (f.shape === 'id') {
      const ids = [].concat(f.allowed || []);
      const known = ids.slice(0, 6).join(', ') + (ids.length > 6 ? `, … ${ids.length - 6} more` : '');
      return `${f.member}( id = \`${f.value}\` ) names an id no view of this class declares (known: ${known}) — the frontend finds no parent control, logs it and discards the nested view${hint}`;
    }
    if (f.shape === 'refused') return `${f.control} '${f.value}' takes only ${f.expected} through ${f.member}( ), and a nested view arrives as an XMLView — the insert raises in the browser, is logged and the nested view is discarded; nest into a container that takes any control`;
    return f.shape === 'insert'
      ? `${f.control} '${f.value}' has no method ${f.member}( ) — the insert fails in the browser, is logged and the nested view is discarded${hint}`
      : `${f.control} '${f.value}' has no method ${f.member}( ) — the call fails in the browser and is logged, and nothing clears the anchor before the nested view goes in${hint}`;
  },
  check,
});
