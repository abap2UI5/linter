import { defineRule } from '../rule.mjs';
import { parenRegion, statementSpan } from '../abap.mjs';
import { removalOn, removedClause } from '../deprecations.mjs';

function check({ code, source, src, report, abap2ui5 }) {
  /* The manual model pushes do NOTHING. The framework compares the model
   * state before main( ) with the state after it returned and, when they
   * differ, sends it to every open view slot by itself - so view_model_update
   * and its four siblings are deliberately EMPTY methods in
   * z2ui5_cl_ui5_client, kept in the interface only so existing apps keep
   * compiling. A leftover call is not just dead weight, it is misleading: it
   * reads as "the model is pushed here" at a place where nothing happens.
   * Deleting it is the whole correction, so it carries the fix.
   *
   * abap2UI5 then REMOVED all five (1.151.0, the deprecations data): on that
   * release a leftover call is no dead weight but a class that does not
   * activate. Whether the configured release (`abap2ui5`, unset = main) is
   * one of those is the data's, so is the release in the sentence (rule 17);
   * the finding is an error there and the warning it always was before. */
  for (const m of code.matchAll(/client->((?:nest2?_)?view_model_update|popup_model_update|popover_model_update)\s*\(/gi)) {
    const open = src.indexOf('(', m.index + m[0].length - 1);
    const { end } = parenRegion(src, open);
    /* Only a statement of its own is deleted - these methods return nothing,
     * so that is the only shape they legally have, and a call this pass
     * cannot see the end of is reported without a fix rather than cut. */
    const dot = src.slice(end + 1).match(/^\s*\./);
    /* The statement starts at the HANDLE, not at `client`: `li_client->…( ).`
     * and `me->client->…( ).` are the same call, and a span measured from
     * `client` cut the statement out from the middle and left `li_` and
     * `me->` behind - invalid ABAP the second pass called clean. */
    let head = m.index;
    while (head > 0 && /[\w>-]/.test(code[head - 1])) head--;
    const removed = removalOn(abap2ui5, m[1], 'method');
    report({
      member: m[1], offset: head,
      ...(removed ? { removedIn: removed.since, severity: 'error' } : { severity: 'warning' }),
      ...(dot ? { fixes: [{ ...statementSpan(source, head, end + 1 + dot[0].length), text: '' }] } : {}),
    });
  }
}

export default defineRule({
  id: 'obsolete-model-update',
  severity: 'error',
  category: 'lifecycle',
  scope: 'app',
  fixable: true,
  message: (f) => (f.removedIn
    ? `client->${f.member}( ) ${removedClause(f.removedIn)}; delete the call — the framework pushes the model by itself whenever a roundtrip changed it`
    : `client->${f.member}( ) does nothing — the framework pushes the model by itself whenever a roundtrip changed it; delete the call`),
  check,
});
