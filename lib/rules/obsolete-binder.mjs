import { defineRule } from '../rule.mjs';
import { parenRegion } from '../abap.mjs';
import { removalOn, removedClause } from '../deprecations.mjs';

function check({ code, src, report, abap2ui5 }) {
  /* _bind_edit is obsolete - _bind is two-way as well, and _bind_edit is a
   * pure alias for it now. The one exception this rule used to make is gone
   * with the parameters it was made for: custom_mapper_back /
   * custom_filter_back are still ACCEPTED for source compatibility but no
   * longer evaluated ("per-direction mapping is gone"), so a call passing one
   * is no longer the only way to say what it says - it says nothing. It is
   * reported like every other, but without the fix: dropping an argument is
   * not a rename, and _bind has no parameter to rename it to.
   *
   * abap2UI5 removed _bind_edit in 1.151.0 (the deprecations data): on that
   * release and later the class does not activate, so the finding is an
   * error there and says since when; on an older configured release
   * (`abap2ui5`) it is the warning it always was. */
  for (const m of code.matchAll(/client->(_bind_edit)\s*\(/gi)) {
    const open = src.indexOf('(', m.index + m[0].length - 1);
    const { body } = parenRegion(src, open);
    const back = body.match(/\bcustom_(?:mapper|filter)_back\b/i);
    // autofixable where the call is identical apart from the method name
    const token = m.index + m[0].indexOf(m[1]);
    const removed = removalOn(abap2ui5, m[1], 'method');
    report({
      member: m[1], value: back?.[0], offset: m.index,
      ...(removed ? { removedIn: removed.since, severity: 'error' } : { severity: 'warning' }),
      ...(back ? {} : { fixes: [{ start: token, end: token + m[1].length, text: '_bind' }] }),
    });
  }
}

export default defineRule({
  id: 'obsolete-binder',
  severity: 'error',
  category: 'lifecycle',
  scope: 'app',
  fixable: true,
  message: (f) => {
    const head = f.removedIn ? `client->${f.member}( ) ${removedClause(f.removedIn)};` : `client->${f.member}( ) is obsolete —`;
    if (!f.value) return `${head} use client->_bind( )`;
    return f.removedIn
      ? `${head} use client->_bind( ), and drop ${f.value} along with the rename`
      : `${head} use client->_bind( ); ${f.value} is still accepted for source compatibility but no longer evaluated, so drop it along with the rename`;
  },
  check,
});
