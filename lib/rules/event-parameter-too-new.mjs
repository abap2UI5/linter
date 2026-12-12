import { defineRule } from '../rule.mjs';
import { lt, memberOf, parseVer, withinFloor } from '../ui5-meta.mjs';

/* Called per event READ - the parameters one `_event( )` call hands back
 * (`ps`: member = the event, name = the parameter; one attribute, one
 * offset). One finding for all of that read's parameters the floor does not
 * have: four modifier keys read in one `t_arg` are one decision about one
 * call, and they were four findings at one position until 2026-12 (12 in a
 * samples-controls app). `member` is the first of them in read order and
 * `params` lists them all with their @since; `since` is the newest. Returns
 * the names it reported - an unknown parameter is judged only among the
 * others. */
function check({ data, floor, full, minUi5, ps, report }) {
  // per EVENT, never against the flat member map: two events of one
  // control may declare the same parameter name with different
  // histories, and the flat map keeps only one of them
  const event = ps[0].member;
  const eventDecl = memberOf(data, full, event, ['events'])?.decl;
  const params = [];
  for (const p of ps) {
    const since = eventDecl?.params?.[p.name]?.since;
    if (!since || withinFloor(since, floor) || params.some((x) => x.name === p.name)) continue;
    params.push({ name: p.name, since });
  }
  if (!params.length) return new Set();
  const newest = params.reduce((a, b) => (lt(parseVer(a), parseVer(b.since)) ? b.since : a), params[0].since);
  report({
    control: full,
    member: params[0].name,
    event,
    since: newest,
    params,
    minUi5,
    offset: ps[0].offset,
  });
  return new Set(params.map((x) => x.name));
}

const ref = (name) => `$parameters>/${name}`;

export default defineRule({
  id: 'event-parameter-too-new',
  severity: 'warning',
  category: 'version',
  scope: 'node',
  message: (f) => {
    const params = f.params?.length > 1 ? f.params : null;
    if (!params) return `${f.control} ${f.event}: the event parameter ${ref(f.member)} is @since ${f.since} — newer than the ${f.minUi5} floor`;
    const one = params.every((x) => x.since === params[0].since);
    return `${f.control} ${f.event}: the event parameters ${params.map((x) => ref(x.name) + (one ? '' : ` (@since ${x.since})`)).join(', ')} are ${one ? `@since ${f.since}` : 'all'} — newer than the ${f.minUi5} floor`;
  },
  check,
});
