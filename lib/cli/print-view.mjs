/*
 * lib/cli/print-view - `--print-view`: the reconstructed document(s) of the
 * files of a run, as XML, one after another under a line naming the file and
 * the method the document is built in. The view every view rule judged - the
 * other half of an issue against the linter, beside the source around a
 * finding (--report-false-positives).
 *
 * An attribute whose value the reconstructor dropped (`unresolvedAttrs`) is
 * shown as dropped: a comment before its element, `<!-- text: unresolved
 * (lv_txt) -->`, so the output answers the question the run summary's "read
 * in part" raises. A class that yields no document says why. It writes no
 * file and reaches no verdict.
 */
import fs from 'fs';
import path from 'path';
import { prepareAbap } from '../reconstruct.mjs';
import { abapModel } from '../abap-model.mjs';
import { scrub } from '../abap.mjs';
import { frozenBuilderOf } from '../builders.mjs';
import { isXmlSource } from '../check.mjs';

const ESC = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// `--` may not stand inside an XML comment
const COMMENT = (v) => String(v).replace(/\s+/g, ' ').replace(/--/g, '- -');

/** One document as indented XML - an iterative walk, as toXml( )'s is (no
 *  recursion over a tree: AGENTS.md rule 9). */
export function prettyXml(root) {
  const out = [];
  const pending = [[root, 0]];
  while (pending.length) {
    const [node, depth] = pending.pop();
    const pad = '  '.repeat(depth);
    if (typeof node === 'string') { out.push(pad + node); continue; }
    if (node.name === null) {
      for (let i = node.children.length - 1; i >= 0; i--) pending.push([node.children[i], depth]);
      continue;
    }
    const q = node.ns ? `${node.ns}:${node.name}` : node.name;
    for (const a of node.unresolvedAttrs ?? []) {
      out.push(`${pad}<!-- ${COMMENT(a)}: unresolved (${COMMENT(node.unresolvedValues?.get(a) ?? '?')}) -->`);
    }
    const attrs = node.attrs.map(([n, v]) => ` ${n}="${ESC(v)}"`).join('');
    if (!node.children.length) { out.push(`${pad}<${q}${attrs}/>`); continue; }
    out.push(`${pad}<${q}${attrs}>`);
    pending.push([`</${q}>`, depth]);
    for (let i = node.children.length - 1; i >= 0; i--) pending.push([node.children[i], depth + 1]);
  }
  return out.join('\n');
}

/* Why an ABAP source yields no document. */
function noViewReason(source, prep) {
  const frozen = frozenBuilderOf(scrub(source));
  if (frozen) return `it is written on the frozen ${frozen} builder, whose view is not read`;
  if (!prep.usesBuilder) return 'it builds no view with z2ui5_cl_ui5_view_builder';
  const n = prep.unplacedTokens ?? prep.helperTokens ?? 0;
  return `its builder calls are outside any chain the reconstructor follows${n ? ` (${n} call(s) not placed)` : ''}`;
}

/**
 * Print the documents of `files` (`sources` maps a file to its text, for
 * --stdin). `say` takes the header lines, `print` the documents - stdout
 * both, or the headers on stderr beside a machine format.
 */
export function printViews(files, { classIndex = null, sources = new Map(), say, print }) {
  for (const file of files) {
    const source = sources.get(file) ?? fs.readFileSync(file, 'utf8');
    const shown = path.relative(process.cwd(), file) || file;
    if (isXmlSource(file, source)) {
      say(`── ${shown}`);
      print(source.replace(/\s+$/, ''));
      continue;
    }
    const prep = prepareAbap(source, { classIndex });
    const docs = prep.nodes.filter((n) => n.children?.length || n.name !== null);
    if (!docs.length) {
      say(`── ${shown}: no view - ${noViewReason(source, prep)}`);
      continue;
    }
    // an inherited view is built in the composed text (lib/inherited-view.mjs)
    const model = abapModel(prep.inherited?.content ?? source);
    docs.forEach((node, i) => {
      const at = typeof node.offset === 'number' ? model.methodAt(node.offset) : null;
      const method = at?.fullName;
      const inherited = prep.inherited && node.offset >= prep.inherited.ownLength
        ? ` of ${at?.class || prep.inherited.chain[0]}, inherited` : '';
      say(`── ${shown}${docs.length > 1 ? ` (document ${i + 1} of ${docs.length})` : ''}${method ? ` - built in ${method}( )${inherited}` : ''}`);
      print(prettyXml(node));
    });
  }
}
