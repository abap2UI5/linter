import { defineRule, short } from '../rule.mjs';
import { deprecationApplies, deprecationSince, deprecationWithinHorizon, replacementOf } from '../ui5-meta.mjs';

/* Called for a deprecated member, and - with `value` - for a deprecated
 * value of an enum-typed property (the walk's value check hands the value's
 * own deprecation in as `member.decl.deprecated`). */
function check({ attr, data, floor, full, horizon, member, offset, reportAfterTarget, report, value }) {
  const written = value === undefined ? {} : { value };
  if (member.decl?.deprecated && deprecationApplies(member.decl.deprecated, floor)) {
    report({
      control: full,
      member: attr,
      ...written,
      deprecated: member.decl.deprecated,
      offset,
    });
  } else if (member.decl?.deprecated && deprecationWithinHorizon(member.decl.deprecated, horizon)) {
    reportAfterTarget({
      kind: 'member', control: full, member: attr, ...written, since: deprecationSince(member.decl.deprecated),
      deprecated: member.decl.deprecated, offset,
    }, replacementOf(data, full, member.decl.deprecated));
  }
}

export default defineRule({
  id: 'member-deprecated',
  severity: 'warning',
  category: 'version',
  scope: 'node',
  message: (f) => {
    // an entry whose text is empty (`@deprecated Since version 1.9.1.` and
    // the text on the next line) says its release instead of `[object Object]`
    const why = typeof f.deprecated === 'object' && f.deprecated
      ? f.deprecated.text || (f.deprecated.since ? `since ${f.deprecated.since}` : '')
      : f.deprecated;
    return `${f.control} ${f.member}${f.value !== undefined ? `="${f.value}"` : ''} is deprecated${why ? ` (${short(why, 70)})` : ''}`;
  },
  check,
});
