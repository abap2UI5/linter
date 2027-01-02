import { defineRule } from '../rule.mjs';
import { XML_RESERVED_PREFIX } from '../view-document.mjs';

/* The attributes of one element, whatever it is - a control, an aggregation
 * tag, native markup: the prefix of an ATTRIBUTE has to be declared just like
 * a tag's. `core:require` without an `xmlns:core` is the usual one, and the
 * parser refuses the document over it although every tag resolves. One
 * finding per prefix, and none for the prefix of the element's own tag, which
 * is reported there. An attribute whose value did not resolve has a name all
 * the same. */
function checkAttributes({ node, control, prefixOf, nsOf, report }) {
  const declared = nsOf(node);
  if ('*' in declared) return;
  const said = new Set([prefixOf(node)]);
  const written = [
    ...(node.attrs ?? []).map(([name, , at]) => [name, at]),
    ...[...(node.unresolvedAttrs ?? [])].map((name) => [name, node.unresolvedAt?.get(name)]),
  ];
  for (const [name, at] of written) {
    const colon = String(name).indexOf(':');
    if (colon <= 0) continue;
    const prefix = name.slice(0, colon);
    if (XML_RESERVED_PREFIX.test(prefix) || prefix in declared || said.has(prefix)) continue;
    said.add(prefix);
    report({ control, member: prefix, value: name, offset: at ?? node.offset });
  }
}

/* Called for a control tag (`control` its local name) and for an
 * aggregation tag (`control` the tag name as written), and with
 * `attributes: true` for the attributes of any element. */
function check({ node, control, prefixOf, nsOf, attributes = false, report }) {
  if (attributes) {
    checkAttributes({ node, control, prefixOf, nsOf, report });
    return;
  }
  /* A prefix used but never declared: the control ends up in the wrong
   * namespace and does not load. The prefix travels in EITHER form - in
   * `ns`, or inside the name the way the builder writes `core:Icon` - and
   * resolve( ) reads both; this check read only `ns`, so the name form
   * resolved to nothing and the node was silently unjudged, while the same
   * view written with `ns = \`core\`` was reported. */
  /* A declaration the reconstructor could not read counts: an `xmlns:x`
   * with an unresolved value is in the map (as null), and an attribute with
   * an unresolved name may declare any prefix ('*', namespaceScopes in
   * lib/properties.mjs). */
  const prefix = prefixOf(node);
  const declared = nsOf(node);
  if (prefix && !(prefix in declared) && !('*' in declared)) {
    report({ control, member: prefix, offset: node.offset });
  }
}

export default defineRule({
  id: 'undeclared-namespace',
  severity: 'error',
  category: 'structure',
  scope: 'node',
  fixable: true,
  message: (f) => (f.value
    ? `the attribute ${f.value} of <${f.control}> uses the namespace prefix '${f.member}', which is never declared (xmlns:${f.member}) — the browser's XML parser refuses the whole document and the view never loads`
    : `namespace prefix '${f.member}' is used but never declared (xmlns:${f.member})`),
  check,
});
