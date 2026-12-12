import { defineRule } from '../rule.mjs';
import { parseVer, withinFloor } from '../ui5-meta.mjs';

/* Called for a value of the closed set (invalid-property-value accepted
 * it); `tooNewMembers` are the attributes member-too-new reported - their
 * values are not judged a second time. */
function check({ allowed, attr, control, data, enumTypes = null, floor, minUi5, offset, throws = false, tooNewMembers, type, value, report }) {
  const written = value;
  const at = allowed.indexOf(written);
  const enums = data.__enums || {};
  const enumSince = data.__enumSince || {};
  /* The value exists — but since WHEN? An enum VALUE introduced after
   * the floor was invisible to every gate (the member-level @since sits
   * on the property, not the value) — samples-controls carried this as a
   * documented residual limit and a by-policy manual check. The
   * generator now keeps the per-value @since from the enum's JSDoc.
   * Keyed by the runtime VALUE, which is what the attribute parses to -
   * so the written key is translated back through the same index (or, for
   * a second key of one value, through enumAliases). */
  const since = enumTypes ? unionSince(enumTypes, written, enums, enumSince)
    : enumSince[type]?.[data.__enumAliases?.[type]?.[written]?.value ?? enums[type]?.[at] ?? written];
  if (since && !withinFloor(since, floor) && !tooNewMembers.has(`${offset}:${attr}`)) {
    report({
      control, member: attr, value: written, memberType: type, since, minUi5, offset,
      /* A setter that validates against several enums (`setterEnums`) THROWS
       * on a value its release does not know - below the value's @since it
       * is in neither enum - so the view fails to load: an error, where a
       * declared enum's unknown key is logged and the default kept. */
      ...(throws ? { throws: true, severity: 'error' } : {}),
    });
  }
}

/* The release a value of a setter's enum union came: the EARLIEST of the
 * enums holding it, since the setter accepts it once any one does - and none
 * when one of them carries no @since for it (it predates version tracking).
 * Values, not keys: a string property's parseValue maps nothing. */
function unionSince(types, value, enums, enumSince) {
  let best = null;
  for (const t of types) {
    if (!enums[t]?.includes(value)) continue;
    const s = enumSince[t]?.[value];
    if (!s) return null;
    if (!best || !withinFloor(best, parseVer(s))) best = s;
  }
  return best;
}

export default defineRule({
  id: 'enum-value-too-new',
  severity: 'warning',
  category: 'version',
  scope: 'node',
  message: (f) => `${f.control} ${f.member}="${f.value}" is @since ${f.since} — the enum value is newer than the ${f.minUi5} floor`
    + (f.throws ? `; the setter accepts only a value of ${f.memberType} and throws on one its release does not know, so the view fails to load there` : ''),
  check,
});
