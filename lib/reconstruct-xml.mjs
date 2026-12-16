/*
 * reconstruct-xml — the serializer of the reconstructor: a reconstructed
 * tree to the XML view document (`toXml( )`).
 *
 * Part of the reconstructor, whose one entry point is `prepareAbap( )` in
 * lib/reconstruct.mjs; it imports nothing.
 */

const XML_ESC = (v) => String(v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  .replace(/\n/g, '&#xA;').replace(/\r/g, '&#xD;').replace(/\t/g, '&#x9;');

/* Iterative, like every walk over a tree (tree.mjs): a closing tag waits on
 * the stack as a string while the children above it are written. */
export function toXml(root) {
  const out = [];
  const pending = [root];
  while (pending.length) {
    const node = pending.pop();
    if (typeof node === 'string') { out.push(node); continue; }
    if (node.name !== null) {
      const q = node.ns ? `${node.ns}:${node.name}` : node.name;
      const attrs = node.attrs.map(([n, v]) => ` ${n}="${XML_ESC(v)}"`).join('');
      if (!node.children.length) { out.push(`<${q}${attrs}/>`); continue; }
      out.push(`<${q}${attrs}>`);
      pending.push(`</${q}>`);
    }
    for (let i = node.children.length - 1; i >= 0; i--) pending.push(node.children[i]);
  }
  return out.join('');
}
