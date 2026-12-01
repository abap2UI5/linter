import { defineRule } from '../rule.mjs';

/* Called by the reconstructor for a builder call z2ui5_cl_ui5_view_builder
 * refuses at run time. The class checks its own input and raises
 * z2ui5_cx_ui5_util_error - in main( ), before a view exists, so the app
 * answers every start with an error page (z2ui5_cl_ui5_view_builder, methods
 * ele, name_check and attr_value):
 *
 *   no-value     a( n = `x` ) with none of v, b and t
 *   two-values   a( ) with more than one of them - an EMPTY v beside b or t
 *                is tolerated there, so v counts only where the source shows
 *                it has content (`certainV`: a literal with text, a client
 *                call); a variable may be empty and is not judged
 *   ns-colon     ele( ns = `core:` ) - the builder writes the colon itself
 *   name-prefix  ele( n = `core:Icon` ns = `core` ) - renders core:core:Icon
 *   invalid-name an element name no XML parser reads: empty, a character
 *                outside [A-Za-z0-9_.-:], a first character that is a digit,
 *                `.`, `-` or `:`, a trailing or a second colon
 *
 * Only what is written out is judged: a name or a prefix the reconstructor
 * could not resolve to a literal is somebody else's value. */
const NAME_CHARS = /^[A-Za-z0-9_.\-:]+$/;

/** Whether the builder's name_check( ) refuses `name`. */
export function invalidXmlName(name) {
  const s = String(name);
  return !s || !NAME_CHARS.test(s) || /^[0-9.\-:]/.test(s) || s.endsWith(':') || s.split(':').length > 2;
}

function check({ kind, member, value = null, offset, report }) {
  report({ kind, member, ...(value !== null ? { value } : {}), offset });
}

const SENTENCE = {
  'no-value': (f) => `a( n = \`${f.member}\` ) passes none of v, b and t`,
  'two-values': (f) => `a( n = \`${f.member}\` ) passes more than one of v, b and t`,
  'ns-colon': (f) => `the namespace prefix '${f.value}' carries a colon, which the builder writes itself`,
  'name-prefix': (f) => `the element name '${f.member}' carries a prefix beside ns = '${f.value}' - pass one of them`,
  'invalid-name': (f) => `'${f.member}' is not a valid XML name`,
};

export default defineRule({
  id: 'builder-call-raises',
  severity: 'error',
  category: 'structure',
  scope: 'tree',
  message: (f) => `${(SENTENCE[f.kind] ?? SENTENCE['invalid-name'])(f)} — the view builder raises on this call: no view is built, the app answers with an error`,
  check,
});
