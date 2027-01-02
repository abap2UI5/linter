/*
 * reconstruct — view-builder calls in an ABAP class -> XML view document(s)
 * + a typed mock JSON model.
 *
 * The builder is `z2ui5_cl_ui5_view_builder` (ele/tag/a/end) — see
 * lib/builders.mjs, which owns the verb mapping; everything here works on
 * the ROLE of a verb, never on its spelling, and the dialect of a source is
 * decided by the factory it names.
 *
 * Extracted from abap2UI5/samples-controls scripts/render-smoke.mjs. The
 * reconstruction covers the linear factory-chain idiom (one descend/ascend
 * stack) and the handle-aware idiom (view parts built in helper methods that
 * take and return a builder handle). A class whose builder calls cannot be
 * attributed statically reports helperTokens > 0 — the caller decides whether
 * that is a warning or a failure.
 *
 * Substitutions while reconstructing (the harness controls both sides, so
 * exact framework path names do not matter):
 *   client->_bind( var )                        -> {/VAR}
 *   client->_bind( val = var path = abap_true ) -> /VAR   (bare path)
 *   client->_event*( ... ) / follow_up_action( )  -> .eB()  (stub handler)
 *   a( b = <abap_bool> )                        -> true
 *   a( t = <text> )                             -> the value, braces and
 *                                                  backslashes escaped the
 *                                                  escape_literal( ) way
 *   |...{ expr }...| templates, `lit` && chains -> resolved statically
 */
import { nodesOf } from './tree.mjs';
import { runRule } from './rule.mjs';
import chainUnbalancedParens from './rules/chain-unbalanced-parens.mjs';
import { scrub } from './abap.mjs';
import { dialectOf, frozenBuilderOf } from './builders.mjs';
import { inheritedSource } from './inherited-view.mjs';
import { statementSpans } from './abap-model.mjs';
import { unreadNotes, OWN, assignmentHead, isOp, makeResolver, up } from './reconstruct-resolve.mjs';
import { foreignHelpersOf, foreignCallRe, extractDocsWithHelpers, extractDocs } from './reconstruct-replay.mjs';
import { deriveModel, applyOmit, parseData, parseRootWrites } from './reconstruct-model.mjs';
import { toXml } from './reconstruct-xml.mjs';

/* The exports of `./reconstruct` (package.json), unchanged since the module
 * was split along them: the value resolver, the replay, the model derivation
 * and the serializer each live in a module of their own. */
export { SKIP, escapeLiteral, bindingOf, makeResolver } from './reconstruct-resolve.mjs';
export { consumerIn, extractDocs, extractDocsWithHelpers, builderHelpersOf } from './reconstruct-replay.mjs';
export { declaredTypesOf, declarationElements, deriveModel } from './reconstruct-model.mjs';
export { toXml } from './reconstruct-xml.mjs';

// ---------------------------------------------------------------------------
// ABAP class source -> { nodes, docs, model, notes, helperTokens }
// ---------------------------------------------------------------------------
/* `classIndex` (classIndexOf( ) in guide-rules.mjs) - the other classes and
 * interfaces of the run - resolves a type the class borrows from one of
 * them (`TYPE zcl_other=>ty_s_row`); without it such a type is unknown. */
export function prepareAbap(abapSource, { classIndex = null } = {}) {
  const content = scrub(abapSource);
  const source = String(abapSource);
  // the unread notes of `notes` with their 1-based line and column
  const own = reconstructClass(content, classIndex);
  own.unread = unreadNotes(own.notes, source);
  /* An app by INHERITANCE that builds nothing itself displays the view an
   * ancestor builds, with its own methods where it redefines them
   * (inheritedSource( ) in lib/inherited-view.mjs writes that one class).
   * Taken only when the replay of it is complete - a document, and no
   * builder call outside any chain (an ABSTRACT hook nobody implements, a
   * method of a class outside the run): anything less keeps the class's
   * own reading. `inherited.ownLength` is where the inherited text starts;
   * a position at or past it is the ancestor's, judged in its own file. */
  if (own.usesBuilder || !classIndex || frozenBuilderOf(content)) return own;
  const composed = inheritedSource(content, classIndex);
  if (!composed || !new RegExp(dialectOf(composed.content).factory, 'i').test(composed.content)) return own;
  const prep = reconstructClass(composed.content, classIndex);
  if (!prep.docs.length || prep.helperTokens || prep.unplacedTokens) return own;
  // a document that starts in the class's own text would be its own view
  const inheritedDocs = prep.nodes.filter((n) => typeof n.offset === 'number' && n.offset >= composed.ownLength).length;
  if (!inheritedDocs) return own;
  prep.inherited = { chain: composed.chain, ownLength: composed.ownLength, content: composed.content };
  prep.notes.push(`view inherited from ${composed.chain.join(' < ')} - judged with this class's attributes and methods; what is found in the inherited code is reported on the class it is written in`);
  prep.unread = unreadNotes(prep.notes, source, composed.ownLength);
  return prep;
}

/* The handle idiom the choice of reconstruction in reconstructClass( )
 * counts, read per STATEMENT of the shared model (statementSpans( )):
 *
 *   captured  the targets of the statements that CAPTURE a handle - an
 *             assignment (assignmentHead( )) whose value opens a view
 *             (`factory( )`) or is a builder call on a name
 *             (`[me->]x->ele( …`)
 *   reuse     the statements that START with a builder call on one of those
 *             names (`[me->]page->ele( …`)
 *
 * Read over the whole text before, the capture also counted a named argument
 * (`io_x = page->ele( )` inside a call) and the reuse every LINE that began
 * with such a call - the continuation of `DATA(x) =` on the next line
 * included.
 *
 * The linear scanner is wrong as soon as a captured handle starts TWO or
 * more statements: it concatenates them, so a statement that DESCENDS
 * (`page->ele( \`Panel\` )`) leaves the cursor inside itself and the next one
 * is reparented there. abap2UI5/samples app 382 reported a `footer` "nested
 * inside the aggregation content of SimpleForm" that way - the port is
 * correct, the reconstruction was not. Requiring two CAPTURES missed it,
 * because the later uses are not captures.
 *
 * One such statement is still left to the linear scanner: with nothing after
 * it there is nothing to reparent, and the two paths agree on everything
 * except where the cursor is parked at stringify( ). */
function handleCounts(content, d) {
  const opens = new RegExp(`^\\s*(?:${d.factory}\\(|${OWN}\\w+\\s*->\\s*(?:${d.open}|${d.leaf}|${d.shut})\\s*\\()`, 'i');
  const statements = statementSpans(content);
  const captured = [];
  for (const st of statements) {
    const head = assignmentHead(st.tokens);
    if (head && !head.concat && opens.test(st.text.slice(head.eq.end - st.offset))) captured.push(head.name.toLowerCase());
  }
  if (!captured.length) return { captured, reuse: 0 };
  const names = new Set(captured);
  const verb = new RegExp(`^(?:${d.open}|${d.leaf}|${d.shut})$`, 'i');
  let reuse = 0;
  for (const st of statements) {
    const t = st.tokens.filter((x) => x.kind !== 'pragma');
    const me = t[0]?.kind === 'word' && t[0].upper === 'ME' && isOp(t[1], '->') && t[1].start === t[0].end && t[2]?.start === t[1].end ? 2 : 0;
    const name = t[me];
    if (name?.kind === 'word' && names.has(name.text.toLowerCase()) && isOp(t[me + 1], '->')
      && t[me + 2]?.kind === 'word' && verb.test(t[me + 2].text) && isOp(t[me + 3], '(')) reuse++;
  }
  return { captured, reuse };
}

function reconstructClass(content, classIndex) {
  const notes = [];
  const boundVars = new Set();
  const bindMeta = new Map();
  const resolveExpr = makeResolver(content, boundVars, notes, bindMeta);
  /* Which reconstruction: the linear scanner walks every builder token in file
   * order against ONE cursor. That is exact for a single chain, and wrong the
   * moment the class holds a handle and comes back to it later (a LOOP filling
   * `columns`, a render step handed the container) - the cursor is then
   * wherever the previous statement stopped, so everything after it is
   * silently reparented. The handle-aware path resolves each statement against
   * the handle it is written on, so it is used as soon as the class shows that
   * idiom: a builder-typed method parameter or return, more than one captured
   * handle, or one that a later statement is written on. */
  const d = dialectOf(content);
  /* Both reads start at a word boundary: a `\w+` begun inside a word ends
   * where the one begun at its start ends, so the match is the same - the
   * unanchored form only tried every letter first. */
  const hasBuilderHelper = new RegExp(`\\b(?:RETURNING\\s+VALUE\\(\\w+\\)|\\w+)\\s+${d.handleType}`, 'i').test(content);
  const { captured, reuse } = handleCounts(content, d);
  /* The builder helpers of the other classes of the run this class CALLS
   * (builderHelpersOf( )): `DATA(page) = zcl_views=>factory_view( )` opens a
   * view here as `factory( )` would, `zcl_views=>stringify( page )` hands it
   * over. Only the handle-aware replay knows them. */
  const ownName = content.match(/\bCLASS\s+([\w/]+)\s+DEFINITION\b(?!\s+(?:DEFERRED|LOAD)\b)/i)?.[1].toLowerCase() ?? null;
  const foreign = foreignHelpersOf(classIndex, ownName);
  const foreignCalls = foreign.size ? foreignCallRe(foreign) : null;
  const usesForeign = Boolean(foreignCalls?.factory?.test(content) || foreignCalls?.root?.test(content));
  const structure = [];
  runRule(chainUnbalancedParens, { content, d, report: (f) => structure.push(f) });
  const extracted = hasBuilderHelper || captured.length > 1 || reuse > 1 || usesForeign
    ? extractDocsWithHelpers(content, resolveExpr, notes, structure, d, usesForeign ? { helpers: foreign, calls: foreignCalls } : null)
    : extractDocs(content, resolveExpr, notes, structure, d);
  const { docs: nodes } = extracted;
  /* An element whose name or namespace could not be read is a hole in the
   * document: toXml( ) writes what stands in it into the element above, so a
   * List whose row control is `tag( lv_control )` was rendered without its
   * template and failed a view that runs. Counted like a builder call the
   * replay could not place. */
  let unreadElements = 0;
  for (const root of nodes) for (const n of nodesOf(root)) if (n.unresolvedName) unreadElements++;
  const unplacedTokens = (extracted.unplacedTokens ?? extracted.helperTokens) + unreadElements;
  /* A document a stringify helper rewrites after stringify( ) (the xmlns
   * completion of a views class) is not the document the browser gets: its
   * render is skipped like an incomplete one's, and said so. */
  const rewritten = nodes.filter((n) => n.helperRewrites).length;
  if (rewritten) notes.push(`${rewritten} document(s) handed over by a stringify helper of another class that rewrites the string - not rendered`);
  const helperTokens = extracted.helperTokens + rewritten + unreadElements;
  for (const s of structure) {
    if (s.type === 'open-levels') notes.push(`${s.depth} level(s) left open at stringify( ) - harmless, render( ) closes the tree`);
  }
  /* docKinds is index-aligned with docs: how each document is LOADED, taken
   * from the consuming call rather than sniffed from its root tag. undefined
   * where no consumer was in the same statement - the renderer sniffs then. */
  const { model, modelShape, init, initModel, initModelShape } = deriveModel(content, boundVars, notes, classIndex);
  applyOmit(model, bindMeta);
  if (initModel) applyOmit(initModel, bindMeta);
  /* Which documents the FIRST display shows: those built on the start path
   * (initPath( )). They are judged and rendered against initModel; every
   * other document - a popup built in an event handler, a view that only a
   * later roundtrip displays - keeps the class-wide model, since the handler
   * that fills its attributes has run by the time it is shown. */
  const onInit = (n) => Boolean(init && typeof n.offset === 'number'
    && init.spans.some((s) => n.offset >= s.from && n.offset < s.to));
  const nodeOnInit = nodes.map(onInit);
  const rendered = nodes.map((n, i) => ({ xml: toXml(n), kind: n.displayKind, onInit: nodeOnInit[i] })).filter((r) => r.xml);
  const docs = rendered.map((r) => r.xml);
  const docKinds = rendered.map((r) => r.kind);
  const docOnInit = rendered.map((r) => r.onInit);
  /* The full paths bound with json = abap_true — the property gate judges a
   * scalar-typed property against them (json-bind-on-scalar-property). */
  const jsonPaths = new Set();
  for (const [, meta] of bindMeta) for (const p of meta.json) jsonPaths.add(p);
  /* Every attribute the class declares, whether or not a view binds it —
   * the model/shape only carry BOUND variables, so this is the one place
   * that knows a name like NAME belongs to the model root. */
  const rootFields = new Set([...parseData(content).keys()].map(up));
  /* What the class itself writes into those fields - the second author of
   * every two-way-bound string. See parseRootWrites( ) for why the model
   * cannot stand in for it. */
  const rootWrites = parseRootWrites(content);
  return {
    nodes, docs, docKinds, model, modelShape, notes, helperTokens, unplacedTokens, rootFields, rootWrites, jsonPaths,
    initModel, initModelShape, initialFields: init?.initial ?? new Set(), conditionalFields: init?.conditional ?? new Set(), nodeOnInit, docOnInit,
    structure: structure.filter((s) => !s.note),
    usesBuilder: new RegExp(d.factory, 'i').test(content) || usesForeign,
  };
}
