/*
 * check — the property gate over ONE source, and nothing that needs a
 * browser, a thread or a socket:
 *
 *   checkAbapSource(source, opts)  ABAP class using a view builder -> result
 *   checkXmlSource(xml, opts)      raw .view.xml / .fragment.xml -> result
 *
 * plus the decisions they are made of, each exported so a consumer that
 * assembles the pipeline itself decides them the way CI does (declaresApp,
 * VIEWLESS_APP_RULE, sizeLimitRaised, standDownUnusedNamespaces,
 * frozenBuilderOf).
 *
 * Split out of index.mjs, which re-exports all of it: the entry point also
 * carries checkFiles( ) and with it the renderer (`http`, `os`, `module`) and
 * the worker pool (`worker_threads`), none of which a browser bundle can
 * resolve. Everything here imports only leaf modules - `fs` is read through
 * properties.mjs and the vendored portable profile, both of which a host
 * without a file system bypasses (`data`, `portableProfile`). npm test holds
 * the line: importing `./check` must not load render.mjs or index.mjs.
 */
import xmlIndentation from './rules/xml-indentation.mjs';
import portableApp from './rules/portable-app.mjs';
import frozenViewBuilder from './rules/frozen-view-builder.mjs';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { prepareAbap } from './reconstruct.mjs';
import { checkAbapRules, namedModels, checkSourceRules, obsoleteCcHelperFindings, publicReadFromOutside, SOURCE_RULES } from './abap-rules.mjs';
import { loadSnapshot, checkNodes, parseXml, collectControlIds, collectContainerPages, collectAnchors, collectEnumBindings, collectEnumBoundFields, DEFAULT_TRUE_BOOLEAN, profileTree, WALK_ONLY_RULES } from './properties.mjs';
import { checkIcons } from './icons.mjs';
import { annotate, applyRules, applyDirectives, attachSourceFixes, attachSuggestionFixes, isOptInEnabled, RULES } from './findings.mjs';
import { matchLineEndings } from './fix.mjs';
import { frozenBuilderOf, FROZEN_BUILDERS } from './builders.mjs';
import { scrub, blankLiterals, splitStatements } from './abap.mjs';
import { factsOf, inheritsApp } from './guide-rules.mjs';
import { elementBoundSlots } from './abap-source.mjs';
import { PORTABLE_PROFILE_URL, PORTABLE_RULE } from './portable.mjs';
import { nodesOf } from './tree.mjs';
import { DEFAULTS } from './defaults.mjs';
import { timed } from './timing.mjs';
import { datedUses, distinctUses } from './abap2ui5-usage.mjs';
import { UNIT_RULES } from './rules/index.mjs';
import { runRule } from './rule.mjs';
import { closedSetsOf } from './closed-sets.mjs';

const NODE_RULE_LABELS = new Set(UNIT_RULES.filter((r) => r.scope === 'node' || r.scope === 'document').map((r) => `rule:${r.id}`));
/* Re-exported: what decides which builder a class is on belongs with the
 * rest of the decisions a consumer has to make the same way. */
export { frozenBuilderOf, FROZEN_BUILDERS };
/* ...and the closed sets of abap2UI5 a source is judged against, for a
 * consumer that runs checkNodes( ) / checkAbapRules( ) itself with the
 * `abap2ui5Manifest` it was handed (their `sets` option). */
export { closedSetsOf };

/* The vendored portable profile, read on first use: a run that does not ask
 * for portable-app never opens the file. */
let vendoredPortable = null;
const portableProfileOf = (o) => o.portableProfile
  ?? (vendoredPortable ??= JSON.parse(fs.readFileSync(fileURLToPath(PORTABLE_PROFILE_URL), 'utf8')));

/* The opt-in `portable-app` findings for one source, or none when the
 * `rules` block does not ask for them (lib/portable.mjs). */
const portableFindings = (o, args) => {
  if (!isOptInEnabled(o.rules, PORTABLE_RULE)) return [];
  const out = [];
  runRule(portableApp, { ...args, profile: portableProfileOf(o), report: (f) => out.push(f) });
  return out;
};

/** Everything a repo can say about a finding after the gate produced it:
 *  the `rules` block first (off / another severity / excluded file), then
 *  the source directives. Both need the annotation to have run. Last, the
 *  fixes of what survived are made to write the source's line ending
 *  (matchLineEndings - which needs to know whether crlf-line-ending did). */
const settle = (findings, source, o, stoodDown = []) => matchLineEndings(
  applyDirectives(applyRules(findings, o.rules, o.file), source, {
    rules: o.rules,
    file: o.file,
    // with the property gate off, a directive for one of its rules is unjudged
    ran: (id) => o.properties !== false || !WALK_ONLY_RULES.has(id),
    // ...and so is one for a rule that stood down on this source
    stoodDown,
  }), source);

/** Rule id -> how often it FIRED, counted before the `rules` block, the
 *  directives and any baseline have their say — the instrumentation that
 *  tells a fully suppressed corpus apart from a corpus nothing fired on.
 *  Additive on the result (and in `--json` stats as `ruleHits`). */
const hitCount = (findings) => {
  const hits = {};
  for (const f of findings) hits[f.type] = (hits[f.type] || 0) + 1;
  return hits;
};

/** What one result contributed to the corpus — the numbers behind the run
 *  summary. Zeroes for a file that reconstructed no view at all, which is
 *  itself the interesting case: a gate that judged nothing says so. */
function profileOf(nodeRoots) {
  /* paths / pathsOpaque: the binding paths the property gate asked the
   * derived model about, and how many of those led into a type the class
   * does not declare (not judged) - filled in by checkNodes( ) through
   * `tally`, zero for a source with no model to ask. */
  const out = { documents: nodeRoots.length, controls: 0, aggregations: 0, attributes: 0, bindings: 0, icons: 0, depth: 0, rendered: 0, paths: 0, pathsOpaque: 0, types: {} };
  for (const root of nodeRoots) {
    const p = profileTree(root);
    out.controls += p.controls;
    out.aggregations += p.aggregations;
    out.attributes += p.attributes;
    out.bindings += p.bindings;
    out.icons += p.icons;
    out.depth = Math.max(out.depth, p.depth);
    for (const [name, n] of Object.entries(p.types)) out.types[name] = (out.types[name] || 0) + n;
  }
  return out;
}

const NAMESPACE_RULE = /^(?:undeclared-namespace|unused-namespace-declaration)$/;

/** An app class: an `INTERFACES` statement naming `z2ui5_if_app`, chained or
 *  not. Read with comments and literal content blanked - the framework's own
 *  utility class explains in a comment what "z2ui5_if_app passes" means, and
 *  a regex over the raw text reached that from an `INTERFACES` above it. */
export const declaresApp = (source) => /^[^\S\r\n]*INTERFACES\b[^.]*\bz2ui5_if_app\b/im.test(blankLiterals(scrub(String(source))));

/** An app class, own or inherited: it declares z2ui5_if_app itself, or its
 *  superclass chain reaches a class of `classIndex` that does - the base-app
 *  shape (`zcl_app_base` implements the interface and `main( )`, the
 *  concrete apps inherit and redefine its hooks). A chain that leaves the
 *  index is not an app here: the superclass is unknown, not "no app". */
export const isAppClass = (source, classIndex = null) => declaresApp(source)
  || (classIndex != null && inheritsApp(factsOf(scrub(String(source)))?.superclass, classIndex) === true);

/* A class include abapGit writes beside `zcl_x.clas.abap`: the local test
 * classes, the local implementations and definitions, the macros. Never an
 * app or a view of its own - test classes build views to assert on them - so
 * one is collected only when it implements a framework interface, and judged
 * by INTERFACE_ONLY_RULE alone (checkInterfaceOnly( )). */
export const CLASS_INCLUDE = /\.clas\.(?:testclasses|locals_imp|locals_def|macros)\.abap$/i;
export const isClassInclude = (file) => CLASS_INCLUDE.test(String(file ?? ''));

/** Whether a source implements a method of an abap2UI5 interface - `METHOD
 *  z2ui5_if_client~…` or `ALIASES … FOR z2ui5_if_client~…`: a test double,
 *  an exit. Read with comments and literals blanked. */
export const implementsFrameworkInterface = (source) => /\b(?:METHOD|ALIASES)\b[^.]*?\bz2ui5_if_\w+\s*~/i.test(blankLiterals(scrub(String(source))));

/* What such a source - a class include, or a class that is neither an app
 * nor builds a view - is judged by: the activation errors of removed-api
 * (a method the interface no longer has, a removed name called). A test
 * double of z2ui5_if_client implementing `_event_client` passed a green CI
 * and did not activate on a current system; its include was not even read. */
export const INTERFACE_ONLY_RULE = /^removed-api$/;

/* The rule ids an app class WITHOUT a view is judged by, on top of
 * checkSourceRules( ): the ones that read the class and never the view - a
 * bind on a local, a non-public, a static or a reference; the obsolete
 * calls; the event wires and their handlers; the lifecycle dispatcher and
 * the flow rules over it; the private attribute that fails every roundtrip.
 * Exported: a consumer judging a view-less app class itself filters
 * checkAbapRules( ) with exactly this. */
export const VIEWLESS_APP_RULE = /^(?:binding-to-\w+|app-constructor-mandatory-parameter|obsolete-[\w-]+|event-[\w-]+|handler-without-event|private-app-attribute|nonserializable-attribute|data-reference-below-app-attribute|data-reference-to-local|rtti-attribute-in-app-state|dynpro-statement-in-app|hash-write-without-listener|hash-mode-conflict|loop-work-area-bound|missing-view-display-on-navigated|missing-on-navigated-branch|separate-lifecycle-ifs|unreachable-lifecycle-branch|manual-init-flag|redundant-init-display|lifecycle-is-initial|unconditional-popup-display|display-after-nav-app-call|message-before-navigation|session-state-lost|stateful-without-release|double-display-in-branch|duplicate-for-iterator|timer-tick-changes-state|abap2ui5-api-too-new|nav-target-never-displays|unknown-builder-method)$/;

/* The same question for a class on the FROZEN builder: which ABAP-side rules
 * read the class and not its view. Narrower than VIEWLESS_APP_RULE, because
 * a view-less app has no chain in it and this class has one, written in
 * verbs no rule here models. So only the rules that read a `client->` call,
 * the attributes or the shape of `main( )`:
 *
 *   obsolete-*        a call the framework dropped or renamed
 *   binding-to-*      what a `client->_bind( … )` names - the class's attributes
 *   the lifecycle     manual-init-flag & co. read `main( )`'s IFs and displays
 *   the serializable surface, the release (`abap2ui5-api-too-new`)
 *   get-viewname-removed, message-box-removed-parameter - a `client->` call
 *                     that no longer compiles, whatever builds the view
 *
 * Left out, each for a reason: `unknown-builder-method` (it would report every
 * `page( )` of the old API), the `event-*` family and `handler-without-event`
 * (the old builder raises events through wrappers these do not read, so a
 * handler would look dead), `loop-work-area-bound` and
 * `duplicate-for-iterator` (they read the chain). There is no corpus on the
 * frozen builder left to measure against - the ecosystem migrated - so the
 * list is deliberately the short one; test/review/removed-api.mjs holds a
 * class in the old style to exactly the findings it should get. */
export const FROZEN_APP_RULE = /^(?:binding-to-\w+|app-constructor-mandatory-parameter|obsolete-[\w-]+|private-app-attribute|nonserializable-attribute|data-reference-below-app-attribute|data-reference-to-local|rtti-attribute-in-app-state|dynpro-statement-in-app|hash-write-without-listener|hash-mode-conflict|missing-view-display-on-navigated|missing-on-navigated-branch|separate-lifecycle-ifs|unreachable-lifecycle-branch|manual-init-flag|redundant-init-display|lifecycle-is-initial|unconditional-popup-display|display-after-nav-app-call|message-before-navigation|session-state-lost|stateful-without-release|double-display-in-branch|abap2ui5-api-too-new|get-viewname-removed|message-box-removed-parameter|event-read-by-struct)$/;

/* The rule ids a class judged by only SOME rules never ran - a view-less
 * class, one on the frozen builder. A directive there naming one of them had
 * nothing it could suppress, and that is not "unused": the same waiver is
 * needed the day the view moves back in (settle's `stoodDown`). The two
 * directive rules are always judged. */
const notRunBut = (judged) => RULES.filter((id) => !judged(id) && id !== 'unused-directive' && id !== 'unknown-directive-rule');

/**
 * An unused-namespace-declaration is a claim about the WHOLE view, and it is
 * only as good as the reconstruction behind it. Where part of the view is
 * built in a way the reconstructor does not follow, the prefix may well be
 * used by exactly that part - abap2UI5's own z2ui5_cl_ui5_app_start declares
 * `xmlns:form` for the SimpleForm its create_layout_form( ) helper adds - and
 * the finding came with a deleting --fix that broke the view. So the rule
 * stands down for a class whose reconstruction is known to be incomplete (a
 * builder call it could not place - `unplacedTokens`, which is helperTokens
 * without a mere second stringify( )), and for a prefix the class writes in
 * MORE builder literals (`ns = \`form\``, `\`form:SimpleForm\``,
 * `n = \`core:require\``) than its reconstructed documents carry: one of
 * those uses is in a part of the view nobody here saw. A class whose every
 * use was reconstructed keeps the per-document verdict.
 *
 * Returns the findings that survive and the rules that stood down: a class
 * the rule stood down for was not judged by it, so a waiver of it is
 * unjudged too (settle's `stoodDown`) - not "unused", which told app_start
 * to delete the waiver for the very false positive the stand-down exists
 * for. `findings` is not mutated.
 */
export function standDownUnusedNamespaces(findings, source, prep) {
  const RULE = 'unused-namespace-declaration';
  const incomplete = prep?.unplacedTokens > 0;
  const stoodDown = incomplete ? [RULE] : [];
  if (!findings.some((f) => f.type === RULE)) return { findings, stoodDown };
  const code = scrub(String(source));
  /* per PREFIX, not per finding: every document of the class reports its
   * own unused declarations, and a scan of the whole source per finding
   * made a class of many views quadratic */
  const counted = new Map();
  const inSource = (prefix) => {
    if (counted.has(prefix)) return counted.get(prefix);
    const p = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const n = (code.match(new RegExp(`\\bns\\s*=\\s*[\`']${p}[\`']`, 'gi')) ?? []).length
      + (code.match(new RegExp(`[(=]\\s*[\`']${p}:[A-Za-z]`, 'gi')) ?? []).length;
    counted.set(prefix, n);
    return n;
  };
  const inDocs = new Map();
  const count = (p) => inDocs.set(p, (inDocs.get(p) ?? 0) + 1);
  for (const nodeRoot of prep?.nodes ?? []) {
    for (const node of nodesOf(nodeRoot)) {
      if (!node.name) continue;
      if (node.ns) count(node.ns);
      else if (String(node.name).includes(':')) count(String(node.name).split(':')[0]);
      for (const [n] of node.attrs ?? []) {
        const at = String(n).indexOf(':');
        if (at > 0 && !String(n).startsWith('xmlns')) count(String(n).slice(0, at));
      }
    }
  }
  const kept = findings.filter((f) => f.type !== RULE
    || (!incomplete && inSource(f.member ?? '') <= (inDocs.get(f.member) ?? 0)));
  if (kept.length < findings.length && !stoodDown.length) stoodDown.push(RULE);
  return { findings: kept, stoodDown };
}

/** Whether the class raises a model's size limit anywhere: the constant
 *  outside a literal, or the action name as one. Prose that MENTIONS the
 *  constant (a catalog row quoting a port's notes) is a literal and does not
 *  count. checkAbapSource hands the answer to checkNodes as
 *  `sizeLimitRaised` - rows-hidden-by-visible judges only a class that never
 *  raises the limit. */
export const sizeLimitRaised = (source) => /\bcs_event\s*-\s*set_size_limit\b/i.test(blankLiterals(scrub(String(source))))
  || /[`']SET_SIZE_LIMIT[`']/i.test(String(source));

/* The opt-in rule that reports a bound aggregation seeded past the model's
 * size limit (lib/properties.mjs, `seededRows`). */
export const SIZE_LIMIT_RULE = 'bound-aggregation-over-size-limit';

/** The rows each bound table is SEEN to hold at least, for the opt-in
 *  bound-aggregation-over-size-limit: a Map from the model's upper-case
 *  root name to a count, holding only the tables whose count this source
 *  decides. `model` is the render model prepareAbap derived - a table's
 *  literal `VALUE #( ( … ) ( … ) )` seed is already parsed into its rows
 *  there.
 *
 *  A count is a LOWER bound, and only two shapes give one: the one literal
 *  seed the class has for the table (its rows), or - for a table with no
 *  seed - the APPEND/INSERT statements directly inside `DO <n> TIMES`
 *  blocks (n per statement, the product of nested literal DOs). Anything
 *  that can make the table SHORTER or replace it - DELETE, CLEAR, REFRESH,
 *  FREE, a second seed, a non-literal assignment, a SELECT into it, the
 *  table handed to a method or a FORM - leaves its count undecided, and an
 *  undecided count is not evidence of a large one: the rule is worth having
 *  only if it never reports a list that is short. An APPEND under an IF, a
 *  CASE, a LOOP, a WHILE or a TRY is not counted at all - it may not run. */
const PASS = 'pass';
const LIFECYCLE_BRANCH = /^(?:else)?if \w*client->check_on_(?:init|navigated) ?\( ?\)$/i;
export function seededRowCounts(source, model) {
  const tables = Object.keys(model || {}).filter((k) => Array.isArray(model[k]));
  if (!tables.length) return new Map();
  const statements = splitStatements(blankLiterals(scrub(String(source))))
    .map((s) => s.text.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const counts = new Map();
  for (const table of tables) {
    // a model root is an ABAP name, \w only - nothing to escape
    const ref = `(?:me->)?${table.toLowerCase()}`;
    const mentions = new RegExp(`(?<![\\w>~-])${ref}(?![\\w-])`, 'i');
    const isSeed = new RegExp(`^${ref} ?= ?value\\b`, 'i');
    const isAppend = new RegExp(`^(?:append|insert)\\b(?![\\s\\S]*\\blines of\\b)[\\s\\S]*\\b(?:to|into(?: table)?) ${ref}(?![\\w-])`, 'i');
    const isRead = new RegExp(`^(?:loop at|read table|sort) ${ref}(?![\\w-])`, 'i');
    const isRowWrite = new RegExp(`^${ref} ?\\[`, 'i');
    const isCondition = /^(?:if|elseif|check|while|case|when|assert)\b/i;
    // an assignment to SOMETHING ELSE, the table on the right: a read
    const isOtherAssignment = new RegExp(`^(?!${ref}\\b)[\\w>~\\-\\[\\]() ]+?= `, 'i');
    let seeds = 0, looped = 0, decided = true;
    const stack = [];
    for (const s of statements) {
      const head = s.split(' ', 1)[0].toLowerCase();
      if (/^(?:method|endmethod|form|endform|function|endfunction)$/.test(head)) stack.length = 0;
      if (head === 'do') {
        const times = s.match(/^do (\d+) times$/i);
        stack.push(times ? Number(times[1]) : null);
      }
      // the lifecycle branch the start path runs is no condition on the
      // rows: IF client->check_on_init( ) / check_on_navigated( ), and an
      // ELSEIF of either - any other branch of that IF may not run
      else if (head === 'if') stack.push(LIFECYCLE_BRANCH.test(s) ? PASS : null);
      else if (head === 'elseif' || head === 'else') {
        if (stack.length) stack[stack.length - 1] = head === 'elseif' && LIFECYCLE_BRANCH.test(s) ? PASS : null;
      }
      else if (/^(?:loop|case|while|try|at|provide)$/.test(head)
        || (head === 'select' && !/\b(?:single|into (?:corresponding fields of )?table|appending (?:corresponding fields of )?table)\b/i.test(s))) stack.push(null);
      else if (/^end(?:do|loop|if|case|while|try|at|select|provide)$/.test(head)) stack.pop();
      if (!mentions.test(s)) continue;
      if (/^(?:data|class-data|statics|types|constants|field-symbols|methods|class-methods)\b/i.test(s)) continue;
      if (isSeed.test(s)) { seeds++; continue; }
      if (isAppend.test(s)) {
        const times = stack.filter((n) => typeof n === 'number');
        if (times.length && stack.every((n) => n !== null)) looped += times.reduce((a, n) => a * n, 1);
        continue;
      }
      if (isRead.test(s) || isRowWrite.test(s) || isCondition.test(s)) continue;
      if (/\b_bind(?:_edit)?\s*\(/i.test(s)) continue;
      if (isOtherAssignment.test(s) && !/\b(?:changing|importing|receiving)\b/i.test(s)) continue;
      decided = false;
      break;
    }
    if (!decided || seeds > 1) continue;
    const n = seeds === 1 ? model[table].length : looped;
    if (n > 0) counts.set(table, n);
  }
  return counts;
}

export function checkAbapSource(source, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  /* `timing`: where this source's check spends its time (lib/timing.mjs),
   * carried on the result as `timings`. */
  const timings = o.timing ? new Map() : null;
  const result = isClassInclude(o.file) ? checkInterfaceOnly(source, o, timings) : checkAbapTimed(source, o, timings);
  /* The dated abap2UI5 names this source uses (lib/abap2ui5-usage.mjs), for
   * the run summary's `abap2UI5` row - the release the run needs at least.
   * Read whether or not a release is configured, and whatever the class
   * builds: a helper calling `client->` needs the release as much as an app.
   * Additive and present only when there is one. */
  const uses = timed(timings, 'pass:dated-names', () => distinctUses(datedUses(source)));
  if (uses.length) result.abap2ui5Uses = uses;
  if (timings) {
    /* What checkAbapRules( ) spent outside its rules - reading the class,
     * its wires and chains - as one entry, so the numbers add up. */
    /* The node rules (scope 'node') run INSIDE the property walk, so their
     * time is part of `properties` - taken out of it here, so no
     * millisecond is counted twice. */
    const nodeRule = (k) => NODE_RULE_LABELS.has(k);
    const nodeTime = [...timings].filter(([k]) => nodeRule(k)).reduce((sum, [, ms]) => sum + ms, 0);
    if (timings.has('properties')) timings.set('properties', timings.get('properties') - nodeTime);
    // pass:dated-names runs outside checkAbapRules( ), so it is no part of it
    const named = [...timings].filter(([k]) => k !== 'abap-rules' && k !== 'pass:dated-names' && !k.startsWith('reconstruct') && !k.startsWith('properties') && k !== 'portable' && !nodeRule(k))
      .reduce((sum, [, ms]) => sum + ms, 0);
    const other = (timings.get('abap-rules') ?? 0) - named;
    timings.delete('abap-rules');
    if (other > 0) timings.set('pass:abap-rules (other)', other);
    result.timings = Object.fromEntries(timings);
  }
  return result;
}

/* The verdict on a source judged by INTERFACE_ONLY_RULE alone. `result`
 * is the one checkAbapTimed( ) began, or for a class include - which is not
 * reconstructed, its test classes would build views - a bare one. */
function checkInterfaceOnly(source, o, timings, result = null) {
  const out = result ?? {
    kind: 'abap', usesBuilder: false, docs: [], docKinds: [], model: {}, docModels: [], notes: [],
    helperTokens: 0, findings: [], renderErrors: [], skippedRender: false, stats: profileOf([]),
  };
  out.interfaceOnly = true;
  const found = timed(timings, 'abap-rules', () => checkSourceRules(source, { rules: o.rules, ownObjects: o.ownObjects, abap2ui5: o.abap2ui5, timings }))
    .filter((f) => INTERFACE_ONLY_RULE.test(f.type));
  attachSourceFixes(found, source);
  annotate(found, source);
  out.ruleHits = hitCount(found);
  out.findings = settle(found, source, o, notRunBut((id) => INTERFACE_ONLY_RULE.test(id)));
  return out;
}

function checkAbapTimed(source, o, timings) {
  /* the closed sets of abap2UI5 this source is judged against: the bundled
   * mirrors, or the manifest the run was handed (lib/closed-sets.mjs) -
   * resolved first, so a manifest that is not one fails before any work */
  const sets = closedSetsOf(o.abap2ui5Manifest);
  // a caller that already reconstructed this very source hands it over
  const prep = o.prep ?? timed(timings, 'reconstruct', () => prepareAbap(source, { classIndex: o.classIndex }));
  const result = {
    kind: 'abap',
    usesBuilder: prep.usesBuilder,
    docs: prep.docs,
    docKinds: prep.docKinds,
    model: prep.model,
    // per document: the start-path model for one the first display shows
    docModels: prep.docs.map((_, i) => (prep.docOnInit?.[i] && prep.initModel) || prep.model),
    notes: prep.notes,
    /* Each unread note of `notes` again, where it was written: a value or a
     * call the reconstructor could not read is missing from the view every
     * rule judged, and an editor or a code-scanning tab can only show that
     * at a line. 1-based, like a finding's; a note no reader could place
     * stands at the start of the class. The shape is a contract with the
     * VS Code extension (types.d.ts, `UnreadNote`). */
    unread: prep.unread ?? [],
    helperTokens: prep.helperTokens,
    findings: [],
    renderErrors: [],
    skippedRender: false,
    stats: profileOf(prep.usesBuilder ? prep.nodes : []),
  };
  // the ancestors whose view the class displays (nearest first)
  if (prep.inherited) result.inheritedView = prep.inherited.chain;
  /* A class on the FROZEN builder reconstructs no view, and used to leave with
   * that silence as its whole verdict. It gets `frozen-view-builder` instead -
   * see builders.mjs for why this is the case worth being loud about - and NO
   * VIEW RULE: `page( )`/`button( )` are an API the reconstructor does not
   * model, and guessing at a view it cannot build would trade a silent miss
   * for confident noise.
   *
   * What reads the CLASS and not the view runs as it does for an app whose
   * view is built elsewhere (below): the source-side rules, and for an app
   * class the ABAP-side rules of FROZEN_APP_RULE. Until 2026-11-27 none of
   * them did - this branch returned after its one finding - and a class
   * written from 2024's examples (`_bind_edit( )`, a hand-rolled init flag,
   * `z2ui5_cl_pop_to_confirm`) was told about its builder and nothing else,
   * while abaplint next to it reported three names as not found. Those are
   * exactly the classes that need to hear what replaced them.
   *
   * `obsolete-custom-control` reads the old builder's `_z2ui5( )->timer( )`
   * & co. as eight method NAMES on one receiver
   * (obsoleteCcHelperFindings( ), lib/rules/obsolete-custom-control.mjs) - a Timer does not stop being obsolete because the
   * class around it is on the frozen builder.
   *
   * One token, one finding: `non-released-api` would report the builder's
   * name at the very `=>factory` this rule reports, as moved out - which is
   * what `frozen-view-builder` says there itself. */
  const frozen = prep.usesBuilder ? null : frozenBuilderOf(source);
  if (frozen) {
    result.frozenBuilder = frozen;
    const found = [];
    runRule(frozenViewBuilder, { frozen, source, report: (f) => found.push(f) });
    const at = found[0]?.offset;
    found.push(...obsoleteCcHelperFindings(source));
    const seen = new Set(found.map((f) => `${f.type}@${f.offset}`));
    const add = (f) => {
      if (f.type === 'non-released-api' && f.offset === at) return;
      const key = `${f.type}@${f.offset}`;
      if (seen.has(key)) return;
      seen.add(key);
      found.push(f);
    };
    timed(timings, 'abap-rules', () => checkSourceRules(source, { rules: o.rules, ownObjects: o.ownObjects, abap2ui5: o.abap2ui5, timings, sets })).forEach(add);
    const app = isAppClass(source, o.classIndex);
    if (app) {
      timed(timings, 'abap-rules', () => checkAbapRules(source, { data: null, minUi5: o.minUi5, abap2ui5: o.abap2ui5, rules: o.rules, classIndex: o.classIndex, ownObjects: o.ownObjects, timings, sets }))
        .filter((f) => FROZEN_APP_RULE.test(f.type)).forEach(add);
    }
    attachSourceFixes(found, source);
    result.ruleHits = hitCount(found);
    result.findings = settle(annotate(found, source) ?? [], source, o,
      notRunBut((id) => id === 'frozen-view-builder' || id === 'obsolete-custom-control' || SOURCE_RULES.has(id)
        || (app && FROZEN_APP_RULE.test(id) && !WALK_ONLY_RULES.has(id))));
    return result;
  }
  result.ruleHits = {};
  /* An APP class that opened a builder and handed over no document: the
   * gate judged nothing of its view (`--fail-on-unresolved`). Not a helper
   * class that only builds into a handle it returns or is given - building
   * no document of its own is what it is for - and not an app whose view
   * comes from another class (no builder call here, `appWithoutView`). */
  if (prep.usesBuilder && !prep.docs.length && isAppClass(source, o.classIndex)) result.emptyView = true;
  if (!prep.usesBuilder) {
    /* A class that builds no view. Under `allClasses` it is judged by the
     * source-side rules alone; otherwise it is not judged at all - and not
     * collected either, so this is the library caller's case.
     *
     * Unless it is an APP CLASS. `INTERFACES z2ui5_if_app` with no factory
     * call is the app whose view is built elsewhere - a views class, a
     * generator, a shared renderer - and it used to be invisible: dropped by
     * collectFiles, "no checkable app classes", exit 0, even when the file
     * was named on the command line. It is kept now and judged by what needs
     * no view: the source-side rules, and the ABAP-side rules that read the
     * class itself - a `_bind( )` on the wrong kind of attribute, an
     * obsolete call, an event wire, the lifecycle dispatcher. What it is NOT
     * judged by is anything about the view it does not have: the binding
     * surface (`unbound-public-attribute` would report every attribute the
     * other class binds), the wires against ids, the chain layout. The
     * result says so (`appWithoutView`), and the run summary counts it. */
    const app = isAppClass(source, o.classIndex);
    if (o.allClasses || app) {
      result.findings.push(...timed(timings, 'abap-rules', () => checkSourceRules(source, { rules: o.rules, ownObjects: o.ownObjects, abap2ui5: o.abap2ui5, timings, sets })));
      if (app) {
        result.appWithoutView = true;
        const seen = new Set(result.findings.map((f) => `${f.type}@${f.offset}`));
        for (const f of timed(timings, 'abap-rules', () => checkAbapRules(source, { data: null, minUi5: o.minUi5, abap2ui5: o.abap2ui5, rules: o.rules, classIndex: o.classIndex, ownObjects: o.ownObjects, timings, sets }))) {
          if (VIEWLESS_APP_RULE.test(f.type) && !seen.has(`${f.type}@${f.offset}`)) result.findings.push(f);
        }
        // the class half of the portable profile: actions, nested slots, wires
        result.findings.push(...portableFindings(o, { nodes: [], source, abap: true }));
      }
      attachSourceFixes(result.findings, source);
      annotate(result.findings, source);
      result.ruleHits = hitCount(result.findings);
      result.findings = settle(result.findings, source, o, notRunBut((id) => SOURCE_RULES.has(id)
        || (app && ((VIEWLESS_APP_RULE.test(id) && !WALK_ONLY_RULES.has(id)) || id === PORTABLE_RULE))));
    } else if (implementsFrameworkInterface(source)) {
      // a test double or an exit: collected for what it implements, nothing else
      return checkInterfaceOnly(source, o, timings, result);
    }
    return result;
  }
  /* `properties: false` means "do not run the PROPERTY GATE" — the walk over
   * the view tree that resolves every control and member against the metadata
   * snapshot. It used to mean rather more than that, because the ABAP-side
   * rules were emitted from inside the same block: switching the property gate
   * off silently took the chain-layout family, the frontend wires and the
   * lifecycle rules with it, so a layout-only configuration passed EVERYTHING
   * and looked green doing it. That was measured, and it is the reason a repo
   * wanting only the chain rules had to enumerate and disable fifteen others
   * by hand — a list that grows on every release here.
   *
   * The two are separated now: the snapshot-backed walk stays behind the flag,
   * `checkAbapRules` runs either way. With no snapshot it is handed `data:
   * null` and degrades exactly as it already does for a consumer that has
   * none — the rules that need metadata stay silent, the rest report. */
  const data = o.properties ? (o.data ?? loadSnapshot(o.snapshot)) : null;
  let helperRewritten = false;
  if (o.properties) {
    // which `name>` prefixes a binding may use - the class itself is the only
    // place that can widen the framework's three (SET_ODATA_MODEL)
    const models = namedModels(source);
    /* cs_event-bind_element sets a binding context on a whole view slot at
     * runtime, so relative paths under it resolve against a row the document
     * never names. A static walk cannot see that; the rules that ask "is there
     * a context here" have to be told. */
    const bound = elementBoundSlots(source);
    const raised = sizeLimitRaised(source);
    // the opt-in reads the rows only when asked: an unasked run counts nothing
    const seededRows = isOptInEnabled(o.rules, SIZE_LIMIT_RULE) && raised === false
      ? seededRowCounts(source, prep.model) : null;
    for (const [nodeIndex, nodeRoot] of prep.nodes.entries()) {
      /* A document the FIRST display shows is judged against the start-path
       * model (initModel in reconstruct.mjs): what an event handler assigns
       * has not run yet, and borrowing its value hid an enum bound to an
       * attribute that ships as "" on every start. */
      const onInit = Boolean(prep.nodeOnInit?.[nodeIndex] && prep.initModel);
      /* per DOCUMENT, because the wire binds one slot and a document knows the
       * slot it is displayed into. A document with no consumer in its own
       * statement has no slot to compare, so it keeps the old class-wide
       * answer rather than being judged on a guess. */
      const boundElement = bound.all || (bound.slots.size > 0
        && (!nodeRoot.displaySlot || bound.slots.has(nodeRoot.displaySlot)));
      const nodeFindings = timed(timings, 'properties', () => checkNodes(nodeRoot, {
        data,
        tally: result.stats,
        timings,
        minUi5: o.minUi5,
        deprecatedAt: o.deprecatedAt,
        allow: o.allow,
        distribution: o.distribution,
        model: onInit ? prep.initModel : prep.model,
        shape: onInit ? prep.initModelShape : prep.modelShape,
        initialFields: onInit ? prep.initialFields : null,
        conditionalFields: onInit ? prep.conditionalFields : null,
        sizeLimitRaised: raised,
        seededRows,
        rootFields: prep.rootFields,
        rootWrites: prep.rootWrites,
        jsonPaths: prep.jsonPaths,
        models,
        boundElement,
        fromAbap: true,
        source,
        abap2ui5: o.abap2ui5,
        sets,
      }));
      /* A document handed over by a stringify helper of another class that
       * rewrites the string after stringify( ) (`helperRewrites`, set by
       * the replay - builderHelpersOf( ) in reconstruct-replay.mjs): such helpers
       * complete the root's xmlns declarations, which this walk cannot see.
       * The two namespace rules stand down for it. */
      if (nodeRoot.helperRewrites) {
        result.findings.push(...nodeFindings.filter((f) => !NAMESPACE_RULE.test(f.type)));
        helperRewritten = true;
      } else result.findings.push(...nodeFindings);
    }
  }

  /* the stand-down of unused-namespace-declaration where the reconstruction
   * is incomplete - see standDownUnusedNamespaces */
  const namespaces = standDownUnusedNamespaces(result.findings, source, prep);
  result.findings = namespaces.findings;
  const stoodDown = [...namespaces.stoodDown];
  if (helperRewritten) stoodDown.push('undeclared-namespace', 'unused-namespace-declaration');

  // structural defects of the builder chain itself (an excess shut( )
  // asserts at runtime) - independent of the UI5 metadata, so outside the flag
  result.findings.push(...(prep.structure ?? []));

  {
    // rules that need the class itself, not just the view tree. The id->control
    // map comes from its own views, so an ABAP-side rule can judge what may be
    // done to the control a wire names.
    const controlIds = {};
    const enumFields = new Map();
    /* The same collection, one predicate over: fields bound to a boolean
     * property whose own default is `true`. Two maps rather than one, because
     * the two defects are judged differently — an unseeded ENUM field is
     * wrong on its own, an unseeded BOOLEAN one only where the seed is
     * inconsistent (see absent-boolean-overrides-default). */
    const boolFields = new Map();
    /* …and the enum bindings once more with the properties they feed, root
     * fields included: what a literal the class writes is judged against. */
    const enumBindings = new Map();
    const merge = (into, from) => {
      for (const [table, fields] of from) {
        const prev = into.get(table) ?? new Set();
        for (const f of fields) prev.add(f);
        into.set(table, prev);
      }
    };
    const containerPages = {};
    const anchors = {};
    for (const nodeRoot of prep.nodes) {
      Object.assign(controlIds, collectControlIds(nodeRoot));
      Object.assign(containerPages, collectContainerPages(nodeRoot));
      /* Both collections resolve a property's TYPE, so they say nothing
       * without the snapshot — with `properties: false` the two row rules stay
       * silent rather than guessing, which is the same degradation
       * checkAbapRules already applies to every metadata-backed rule. */
      if (data) {
        collectAnchors(nodeRoot, data, anchors);
        merge(enumFields, collectEnumBoundFields(nodeRoot, data));
        merge(boolFields, collectEnumBoundFields(nodeRoot, data, DEFAULT_TRUE_BOOLEAN));
        for (const [table, fields] of collectEnumBindings(nodeRoot, data)) {
          const into = enumBindings.get(table) ?? new Map();
          enumBindings.set(table, into);
          for (const [field, uses] of fields) into.set(field, [...(into.get(field) ?? []), ...uses]);
        }
      }
    }
    result.findings.push(...timed(timings, 'abap-rules', () => checkAbapRules(source, {
      data, controlIds, containerPages, anchors, enumFields, boolFields, enumBindings, minUi5: o.minUi5, abap2ui5: o.abap2ui5, rules: o.rules, classIndex: o.classIndex, ownObjects: o.ownObjects, timings, sets,
    })));
    // a stand-down that depends on the other classes of the run leaves a
    // waiver of the two attribute rules unjudged (publicReadFromOutside)
    if (publicReadFromOutside(source, o.classIndex)) stoodDown.push('unused-public-attribute', 'unbound-public-attribute');
    result.findings.push(...timed(timings, 'portable', () => portableFindings(o, { nodes: prep.nodes, source, abap: true, data })));
    /* A view inherited from an ancestor (prepareAbap( ), lib/inherited-view.mjs):
     * a position at or past `ownLength` is in the ancestor's code, which is
     * judged - and reported - in the ancestor's own file. What stays is what
     * this class contributes: its redefined hooks, and the ABAP-side rules
     * over its own source, now with the ids and the bound fields of the view
     * it displays. */
    if (prep.inherited) {
      const end = prep.inherited.ownLength;
      result.findings = result.findings.filter((f) => !(typeof f.offset === 'number' && f.offset >= end));
    }
    attachSourceFixes(result.findings, source);
    // severity, wording and the line/column each offset points at
    annotate(result.findings, source);
    result.ruleHits = hitCount(result.findings);
    result.findings = settle(result.findings, source, o, stoodDown);
  }
  return result;
}

/* abapGit's own serialization - the `<abapGit …>` document it writes beside
 * every object (`zcl_app.clas.xml`, `package.devc.xml`), after an optional
 * BOM and XML declaration. It is XML and it is never a view: named on the
 * command line in bulk (`abap2ui5lint src/*`, a pre-commit hook handing over
 * `git diff --name-only`) it used to be read as one whose root control is
 * `abapGit`, an aggregation-in-aggregation error per sidecar. */
/* Whether checkFiles( ) reads a source as a raw XML view rather than as an
 * ABAP class: a `.view.xml` / `.fragment.xml` name, or text that opens
 * with `<`. One predicate for the library and the CLI (the --fix passes,
 * the cache's class index), so the two cannot disagree on a file. */
export const isXmlSource = (file, src) => /\.(view|fragment)\.xml$/.test(String(file ?? '')) || /^\s*</.test(String(src ?? ''));

const ABAPGIT_XML = /^\s*(?:<\?xml[^>]*\?>\s*)?<abapGit\b/;
export const isAbapGitXml = (src) => ABAPGIT_XML.test(String(src));

/* How a raw XML document is loaded, which its FILE says: a `.fragment.xml`
 * goes through Fragment.load, a `.view.xml` through XMLView.create. Left to
 * the renderer's root-tag sniffing, a fragment file that opened with an XML
 * declaration or a comment, declared its FragmentDefinition in the default
 * namespace, or had a bare control as its root was loaded as a VIEW and
 * failed the render gate with "XMLView's root node must be 'View'". */
export const xmlFileKind = (file) => (/\.fragment\.xml$/i.test(String(file ?? '')) ? 'fragment'
  : /\.view\.xml$/i.test(String(file ?? '')) ? 'view' : undefined);

export function checkXmlSource(xml, opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const sets = closedSetsOf(o.abap2ui5Manifest);
  if (isAbapGitXml(xml)) {
    return {
      kind: 'xml', docs: [], model: {}, notes: ['abapGit metadata, not a view - nothing to check'], unread: [], helperTokens: 0,
      findings: [], renderErrors: [], skippedRender: false, stats: profileOf([]), ruleHits: {},
    };
  }
  const root = parseXml(xml);
  const result = { kind: 'xml', docs: [xml], docKinds: [xmlFileKind(o.file)], model: {}, notes: [], unread: [], helperTokens: 0, findings: [], renderErrors: [], skippedRender: false, stats: profileOf([root]), ruleHits: {} };
  if (o.properties) {
    const data = o.data ?? loadSnapshot(o.snapshot);
    result.findings.push(...checkNodes(root, { data, minUi5: o.minUi5, deprecatedAt: o.deprecatedAt, allow: o.allow, distribution: o.distribution, sets }));
    // over the text, as on the ABAP side: an icon name is not always an
    // attribute value (a JSONModel seed in a fragment carries them too) -
    // minus the XML comments, which the ABAP side never had either
    result.findings.push(...checkIcons(xml, { minUi5: o.minUi5, xml: true }));
    result.findings.push(...portableFindings(o, { nodes: [root], source: xml, data }));
    // opt-in: the layout of a raw view (xml-indentation)
    if (isOptInEnabled(o.rules, 'xml-indentation')) runRule(xmlIndentation, { source: xml, report: (f) => result.findings.push(f) });
    attachSuggestionFixes(result.findings, xml, { xml: true });
    annotate(result.findings, xml);
    result.ruleHits = hitCount(result.findings);
    result.findings = settle(result.findings, xml, o);
  }
  return result;
}

