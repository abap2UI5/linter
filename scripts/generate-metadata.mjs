#!/usr/bin/env node
/*
 * Builds data/properties.json — the UI5 metadata snapshot both gates read.
 *
 * Per control: parent class, class-level @since/@deprecated, implemented
 * interfaces, the default aggregation, and every declared member with its
 * type — properties (with their @since and enum/primitive type),
 * aggregations (type + cardinality), associations and events. Plus a
 * global enum table (allowed values per enum type).
 *
 * Shape notes a consumer relies on:
 *   - `multiple` is written on EVERY aggregation and association, resolved the
 *     way ManagedObjectMetadata resolves it: an aggregation that says nothing
 *     is 0..n (`multiple: true`), an association that says nothing is 0..1
 *     (`multiple: false`). A missing key used to mean "0..1" to the reader and
 *     "0..n" to UI5 — sap.m.table.columnmenu.Menu.items was the case.
 *   - `altTypes` is written on an aggregation that declares any (the scalar
 *     types an XML attribute may fill it with) and on no other.
 *   - `members` (name -> @since) covers the DECLARED members only. An event
 *     parameter's @since sits under `events.<name>.params.<param>.since` and
 *     nowhere else, so a parameter named like an aggregation (the two
 *     `appointments` of SinglePlanningCalendar) cannot lend it a version.
 *   - `events.<name>.params` is the metadata's `parameters` block plus every
 *     key the class itself passes to `fire<Name>({ … })`, the latter flagged
 *     `fired: true`: QuickSort declares key/sortOrder and fires `{ item }`, and
 *     an app reading `$parameters>/item` is right to.
 *   - `setterEnums` (a list of DataType names) is written on a property
 *     declared `string` whose hand-written setter throws unless the value is
 *     valid for one of those types (ObjectStatus.state: ValueState or
 *     IndicationColor), and on no other; `setterMin` on one whose setter
 *     throws below that number.
 *   - `events.<name>.paramsOpen: true` where the class fires the event with
 *     an object it does not spell (a variable, a call, a spread): the list is
 *     what is known to be there, not all there is. ColorPickerPopover re-fires
 *     its inner ColorPicker's `oEvent.getParameters( )`. Written only on an
 *     event that has `params`, and absent (never `false`) everywhere else.
 *   - a `deprecated.since` is read from every spelling the sources use
 *     (`As of version 1.20`, `as of 1.20`, `Since version 1.20`, `since 1.115`,
 *     `Since 1.130`); `null` now really means the text names no version.
 *
 * That is what lets the property gate answer, statically:
 *   does this control exist?                       -> unknown-control
 *   does this property/event/association exist?    -> unknown-property
 *   is this value allowed for that property?       -> invalid-property-value
 *   does this aggregation exist on that control?   -> unknown-aggregation
 *   may this control sit in that aggregation?      -> invalid-aggregation-child
 *
 * Source: the OpenUI5 control sources. Resolved from, in order:
 *   OPENUI5_DIR (a full OpenUI5 checkout: <dir>/src/<lib>/src/<libpath>)
 *   node_modules/@openui5/<lib>/src/<libpath>   (the npm packages)
 * The npm packages ship the same sources, so `npm ci` is enough - no
 * OpenUI5 clone needed.
 *
 * Run:  node scripts/generate-metadata.mjs
 *       node scripts/generate-metadata.mjs --check        exit 1 if the
 *                                          committed file is stale (the test
 *                                          uses this — the drift gate)
 *       node scripts/generate-metadata.mjs --out <file>   (consumers)
 *       node scripts/generate-metadata.mjs --libs sap.viz,sap.gantt --out …
 *                                          ADDS libraries to the default set;
 *                                          resolves them from @sapui5/* too
 *       OPENUI5_DIR=/path/to/openui5 node scripts/generate-metadata.mjs --out …
 *       node scripts/generate-metadata.mjs --parse a.js b.js [--base sap/m]
 *                                          parse only the given control sources
 *                                          and print the result as JSON - how
 *                                          the tests pin the parser on small
 *                                          synthetic modules (--base is the
 *                                          module path relative deps resolve
 *                                          against)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/* --out lets a CONSUMER generate a snapshot of its own, with this one
 * generator, at whatever OpenUI5 version its own work is pinned to. That is
 * why this script is published with the package (see files[] in package.json):
 * samples-controls builds the sample universe from an OpenUI5 checkout that can be
 * newer than the @openui5 packages this repo pins, and its scope docs need a
 * snapshot at THAT version. One generator, several invocations - never a
 * second parser. */
const outArg = process.argv.indexOf('--out');
const OUT = outArg !== -1 && process.argv[outArg + 1]
  ? path.resolve(process.argv[outArg + 1])
  : path.join(ROOT, 'data', 'properties.json');

const LIBS = [
  'sap.m', 'sap.f', 'sap.ui.core', 'sap.ui.layout', 'sap.ui.table',
  'sap.ui.unified', 'sap.uxap', 'sap.tnt', 'sap.ui.codeeditor', 'sap.ui.integration',
];

/* Libraries a CONSUMER adds on top, `--libs a,b,c` or UI5_LIBS. ADDITIVE on
 * purpose: replacing the list would let an invocation quietly drop sap.m, and
 * the committed default snapshot has to stay byte-identical so the `--check`
 * drift gate keeps meaning what it means.
 *
 * This exists for the SAPUI5-only libraries - sap.suite.ui.commons, sap.viz,
 * sap.ui.comp, sap.gantt and friends. They are not in the default list because
 * this package pins @openui5 and ships an OpenUI5 snapshot; a consumer that
 * pins @sapui5 too can now cover them WITH THIS GENERATOR rather than writing
 * a second parser. That distinction is not pedantry: two parsers over two
 * checkouts drifted once already, attributing a file-level @deprecated to the
 * control and marking sap.f.DynamicPageTitle deprecated when its class doc
 * says nothing of the kind. */
const libsArg = process.argv.indexOf('--libs');
const EXTRA_LIBS = [
  ...(libsArg !== -1 && process.argv[libsArg + 1] ? process.argv[libsArg + 1].split(',') : []),
  ...(process.env.UI5_LIBS ? process.env.UI5_LIBS.split(',') : []),
].map((s) => s.trim()).filter(Boolean).filter((l) => !LIBS.includes(l));

/* Base classes every control inherits from. They live in the sap.ui.core
 * package but outside its library path, and without them every inheritance
 * chain ends in an unknown class - which would make the gate treat every
 * chain as incomplete and never report an unknown member. */
const BASE_DIRS = [['sap/ui/base', 'sap.ui.core']];

/* Where an installed package can be RESOLVED from, besides this checkout's
 * own node_modules: the render runtime @abap2ui5/linter-render (the @openui5
 * pins live there, and under pnpm the packages sit only beside it), then
 * this package's own resolution (a consumer's tree hoists @openui5 ABOVE
 * node_modules/@abap2ui5/linter, where ROOT/node_modules never looks), then
 * the project the script is run in. The generator ships in the package and
 * is run out of node_modules (samples-controls does), so a lookup that knew
 * only <linter>/node_modules/@openui5 found nothing in any real install and
 * wrote a snapshot of the base classes alone. */
const REQUIRES = (() => {
  const own = createRequire(path.join(ROOT, 'package.json'));
  let cwd = null;
  try { cwd = createRequire(path.join(process.cwd(), 'abap2ui5lint-project.js')); } catch { /* no cwd */ }
  const out = [];
  for (const from of [own, cwd].filter(Boolean)) {
    try { out.push(createRequire(from.resolve('@abap2ui5/linter-render/package.json'))); } catch { /* not there */ }
  }
  return [...out, own, ...(cwd ? [cwd] : [])];
})();
const resolvedPackage = (name) => {
  for (const req of REQUIRES) {
    try { return path.dirname(req.resolve(`${name}/package.json`)); } catch { /* next */ }
  }
  return null;
};

/** The source directory of `libPath` inside package `pkg`, from OPENUI5_DIR
 *  or the npm packages, or undefined. */
const resolveDir = (pkg, libPath) => {
  const candidates = [];
  if (process.env.OPENUI5_DIR) {
    candidates.push(path.join(process.env.OPENUI5_DIR, 'src', pkg, 'src', ...libPath.split('/')));
  }
  candidates.push(path.join(ROOT, 'node_modules', `@openui5/${pkg}`, 'src', ...libPath.split('/')));
  const resolved = resolvedPackage(`@openui5/${pkg}`);
  if (resolved) candidates.push(path.join(resolved, 'src', ...libPath.split('/')));
  /* @sapui5/<pkg> last. The package layout is identical to @openui5's
   * (<pkg>/src/<libPath>) and the class-level @since/@deprecated this
   * generator reads are present and identical in shape - verified against
   * @sapui5/* 1.151.0. Last rather than first so an OpenUI5 library keeps
   * resolving from the OpenUI5 package even where both are installed. */
  candidates.push(path.join(ROOT, 'node_modules', `@sapui5/${pkg}`, 'src', ...libPath.split('/')));
  const sapui5 = resolvedPackage(`@sapui5/${pkg}`);
  if (sapui5) candidates.push(path.join(sapui5, 'src', ...libPath.split('/')));
  return candidates.find((c) => fs.existsSync(c));
};

/** [libPath, sourceDir] per library, from OPENUI5_DIR or the npm packages. */
function libDirs() {
  const out = [];
  for (const lib of [...LIBS, ...EXTRA_LIBS]) {
    const libPath = lib.replace(/\./g, '/');
    const dir = resolveDir(lib, libPath);
    if (dir) out.push([libPath, dir]);
    /* A library the caller ASKED for and that is not installed is an error,
     * not a warning: the snapshot would come out silently short, and a control
     * missing from it is SILENTLY PASSED by the property gate - the worst of
     * the three possible answers. A default library is only warned about,
     * because a partial default snapshot is still useful. */
    else if (EXTRA_LIBS.includes(lib)) {
      console.error(`no sources for ${lib} - install @sapui5/${lib} (or @openui5/${lib}), or drop it from --libs`);
      process.exit(1);
    } else console.error(`WARNING: no sources for ${lib} - skipped`);
  }
  for (const [libPath, pkg] of BASE_DIRS) {
    const dir = resolveDir(pkg, libPath);
    if (dir) out.push([libPath, dir]);
  }
  return out;
}

/* Sorted, because `readdirSync` order is a property of the FILESYSTEM and this
 * walk decides the key order of a committed artefact. ext4 hands back
 * `Dialog.js` before `delegate/`; NTFS sorts case-insensitively and hands back
 * `delegate/` first, so the windows-latest leg generated the same 973 controls
 * with the same values in another sequence and the drift gate called the
 * snapshot stale — on a tree byte-identical to the green ubuntu one.
 *
 * Code-unit order, which is what the committed file already has (uppercase
 * sorts before lowercase, so `Dialog.js` keeps its place): this pins the order
 * that exists rather than renumbering 473 KB to a new convention. */
const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

function collect(dir, moduleBase, acc) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort(byName)) {
    const p = path.join(dir, e.name);
    /* Not UI5 API surface, and worse than noise: sap.ui.integration bundles a
     * minified copy of a dozen core classes (Locale, CustomData, the date
     * calendars, …) under thirdparty/webcomponents. It has no sap.ui.define
     * header to resolve a parent from, and because the walk is last-writer-
     * wins and sap.ui.integration sorts after sap.ui.core, those copies
     * replaced the real entries with `parent: null` - a root class as far as
     * the property gate could tell. */
    if (e.isDirectory() && e.name === 'thirdparty') continue;
    if (e.isDirectory()) collect(p, `${moduleBase}/${e.name}`, acc);
    else if (e.name.endsWith('.js') && !e.name.endsWith('Renderer.js')) acc.push([p, moduleBase]);
  }
}

const dotted = (p, base) => {
  const abs = p.startsWith('.') ? path.posix.join(base, p) : p;
  return abs.replace(/\//g, '.');
};

/* JSDoc blocks in the UI5 sources are full of braces ({@link ...}, {string}),
 * so any brace matching has to skip comments and string literals - counting
 * raw braces silently collapses the metadata sections into each other. */

/** Index just past a comment/string starting at i, or i when there is none. */
function skipTrivia(src, i) {
  const c = src[i];
  if (c === '/' && src[i + 1] === '*') {
    const end = src.indexOf('*/', i + 2);
    return end < 0 ? src.length : end + 2;
  }
  if (c === '/' && src[i + 1] === '/') {
    const end = src.indexOf('\n', i);
    return end < 0 ? src.length : end + 1;
  }
  if (c === '"' || c === "'" || c === '`') {
    let j = i;
    while (++j < src.length && src[j] !== c) if (src[j] === '\\') j++;
    return j + 1;
  }
  return i;
}

/** Body of the balanced {...} starting at src[open] === '{'. */
function braceBody(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const skipped = skipTrivia(src, i);
    if (skipped !== i) { i = skipped - 1; continue; }
    if (src[i] === '{') depth++;
    else if (src[i] === '}' && --depth === 0) return src.slice(open + 1, i);
  }
  return '';
}

/** A `name :` or `"name" :` at position i - returns [name, offsetOfValue]. */
function keyAt(body, i) {
  const m = /^(["']?)(\w+)\1\s*:\s*/.exec(body.slice(i));
  return m ? [m[2], i + m[0].length] : null;
}

/** Offset of a top-level `key :` inside an object body, or -1. Keys are
 *  matched BEFORE string skipping - UI5 writes them both quoted and bare. */
function keyOffset(body, key) {
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    if (depth === 0) {
      const hit = keyAt(body, i);
      if (hit && hit[0] === key) return hit[1];
    }
    const skipped = skipTrivia(body, i);
    if (skipped !== i) { i = skipped - 1; continue; }
    const c = body[i];
    if (c === '{' || c === '[' || c === '(') depth++;
    else if (c === '}' || c === ']' || c === ')') depth--;
  }
  return -1;
}

/** The value of a top-level `key : { ... }` inside an object body, or null. */
function section(body, key) {
  const at = keyOffset(body, key);
  if (at < 0 || body[at] !== '{') return null;
  return braceBody(body, at);
}

/* `@ui5-experimental-since` is a version tag like any other: the member exists
 * and needs at least that release. UI5 uses it where the API may still change.
 * The class-level reader below has always matched both spellings; the three
 * member-level readers matched only `@since`, so an experimental member landed
 * in the snapshot with NO version and was therefore treated as base version -
 * i.e. silently passed by the property gate at any floor. Found via
 * abap2UI5/samples-controls app 432, which binds two @ui5-experimental-since
 * 1.142 properties of sap.m.Tokenizer and passed every gate while declaring a
 * floor of 1.82. One matcher now, so the four sites cannot drift again. */
/* The version itself is `\d+(\.\d+)*` and not `[\d.]+`: a sentence ending
 * right after the number (`@deprecated Since version 1.88.`) handed the reader
 * `1.88.` - 45 entries of the snapshot carried a trailing dot. */
const VERSION = String.raw`(\d+(?:\.\d+)*)`;
const SINCE_RE = new RegExp(String.raw`@(?:ui5-experimental-)?since\s+(?:version\s+)?${VERSION}`, 'i');
const sinceOf = (doc) => doc?.match(SINCE_RE)?.[1];
/* Whether the tag was the experimental one - carried separately because "too
 * new for your floor" and "this API may change under you" are different things
 * to tell a consumer, and only the first is a version question. */
const EXPERIMENTAL_RE = /@ui5-experimental-since\s/i;

/* Every spelling the sources give a deprecation's version. Counted over the
 * ten default libraries: `As of version N` 807, `since N` 256, `as of N` 139,
 * `Since version N` 136, `Since N` 134, `since version N` 18, `Deprecated as
 * of version N` 39 and one `As ofVersion N`. The reader used to know the
 * first three, so 84 entries whose text plainly named a release were stored
 * with `since: null` - which the gate reads as "older than the floor", i.e.
 * deprecated on every release it can target: sap.m.upload.UploadSet.noDataText
 * (`Since version 1.121`) was reported to a 1.71 app. */
const DEPRECATED_RE = new RegExp(
  String.raw`@deprecated(?:\s+deprecated)?(?:\s+(?:as\s+of|since)(?:\s*version)?\s*${VERSION})?([^\n]*)`, 'i',
);

/** `{ since, text }` of a JSDoc block's @deprecated tag, or null without one.
 *  `since` is null when the text names no release. */
function deprecationOf(doc) {
  const dep = doc?.match(DEPRECATED_RE);
  if (!dep) return null;
  // keep the version: a member deprecated in 1.120 is fine for a 1.71 target
  return {
    since: dep[1] || null,
    text: (dep[2] || '').replace(/^[\s.,;:—-]+/, '').replace(/\s+/g, ' ').trim(),
  };
}

/* UI5's own defaults (ManagedObjectMetadata): an aggregation is 0..n unless
 * it says `multiple: false`, an association is 0..1 unless it says `multiple:
 * true`. Written out for both kinds so the snapshot never leaves a reader to
 * guess a default - the reader guessed 0..1 for aggregations, the opposite of
 * what UI5 does, and reported a second child of Menu.items as
 * too-many-children. */
const MULTIPLE_DEFAULT = { aggregations: true, associations: false };

function declEntry(decl, doc, kind) {
  const entry = {};
  const type = decl.match(/\btype\s*:\s*["']([\w.:/]+)["']/)?.[1];
  if (type) entry.type = type;
  const multiple = decl.match(/\bmultiple\s*:\s*(true|false)\b/);
  if (multiple) entry.multiple = multiple[1] === 'true';
  else if (kind in MULTIPLE_DEFAULT) entry.multiple = MULTIPLE_DEFAULT[kind];
  /* An aggregation's `altTypes` - the scalar types XMLTemplateProcessor
   * accepts as an ATTRIBUTE of a 0..1 aggregation (`tooltip="…"`, a Form's
   * `title="…"`). Every other aggregation written as an attribute is dropped
   * by it, which is what aggregation-as-attribute reads this for. Comments
   * are stripped first: SemanticFormElement.fieldLabels carries a
   * commented-out `altTypes` that UI5 does not see either. */
  if (kind === 'aggregations') {
    const alt = decl.replace(/\/\*[\s\S]*?\*\//g, '').match(/\baltTypes\s*:\s*\[([^\]]*)\]/);
    const altTypes = alt ? [...alt[1].matchAll(/["']([\w.]+)["']/g)].map((m) => m[1]) : [];
    if (altTypes.length) entry.altTypes = altTypes;
  }
  /* An event's own parameters, kept PER EVENT rather than merged into the
   * flat member map: sap.m.Menu declares an `item` parameter on both
   * itemSelected (since forever) and beforeClose (@since 1.136), and one
   * flat entry cannot tell an app reading $parameters>/item which of the two
   * it is looking at. */
  const params = section(decl, 'parameters');
  if (params) {
    const parsed = declarations(params, 'parameters');
    if (Object.keys(parsed).length) entry.params = parsed;
  }
  /* Only a defaultValue of TRUE is kept, and the asymmetry is the point.
   * `abap_bool` has no absent state: a field a VALUE #( ) row does not set
   * still ships as a real JSON `false`, which OVERRIDES a `true` default and
   * renders the opposite of what the row meant. A `false` default is what an
   * unset field produces anyway, so storing it would add a column to almost
   * every boolean property to say "no change". Nothing else needs the value,
   * and the snapshot is one line every consumer loads. */
  if (/\bdefaultValue\s*:\s*true\b/.test(decl)) entry.defaultValue = true;
  const since = sinceOf(doc);
  if (since) entry.since = since;
  if (doc && EXPERIMENTAL_RE.test(doc)) entry.experimental = true;
  const dep = deprecationOf(doc);
  if (dep) entry.deprecated = dep;
  return entry;
}

/** Top-level declarations of one metadata section. Handles both the full
 *  form (`name : { type: "...", multiple: true }`) and UI5's shorthand
 *  (`name : "string"`), each with the @since of its preceding JSDoc block.
 *  `kind` is the section's name - it decides the cardinality default. */
function declarations(body, kind) {
  if (!body) return {};
  const out = {};
  let doc = '';
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '/' && body[i + 1] === '*') {
      const end = body.indexOf('*/', i + 2);
      doc = body.slice(i, end < 0 ? body.length : end);
      i = (end < 0 ? body.length : end + 2) - 1;
      continue;
    }
    // a key must be recognized BEFORE strings are skipped - UI5 writes them
    // both bare (text : {...}) and quoted ("text": {...})
    const hit = keyAt(body, i);
    if (hit) {
      const [name, valueAt] = hit;
      if (body[valueAt] === '{') {
        const decl = braceBody(body, valueAt);
        out[name] = declEntry(decl, doc, kind);
        i = valueAt + decl.length + 1;
      } else {
        // shorthand: name : "type"
        const type = /^["']([\w.:/]+)["']/.exec(body.slice(valueAt));
        out[name] = declEntry(type ? `type: "${type[1]}"` : '', doc, kind);
        i = valueAt + (type ? type[0].length : 0);
      }
      doc = '';
      continue;
    }
    const skipped = skipTrivia(body, i);
    if (skipped !== i) i = skipped - 1;
  }
  return out;
}

/** A literal string, safe to interpolate into a RegExp. */
const rxEscape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function classMeta(src, name) {
  /* Every metacharacter, not only the dot: a name is data here, and
   * escaping one of the characters that means something to a regex leaves
   * the rest of them meaning it. Control names are dotted identifiers today,
   * which is why the dot was the one that mattered - not a reason for the
   * next one to be missed. */
  const em = src.match(new RegExp(`\\.extend\\(\\s*["']${rxEscape(name)}["']`));
  /* The class's own JSDoc is the LAST block before its .extend( ) call, with
   * nothing but the assignment in between. Scanning everything above the
   * extend instead picks up whatever @deprecated a neighbouring symbol
   * carries - which is how sap.f.DynamicPageTitle, a current control, came
   * out deprecated: the block above it belongs to a local
   * `var DynamicPageTitleArea = library.DynamicPageTitleArea;`. */
  const before = em ? src.slice(0, em.index) : src.slice(0, 4000);
  const blocks = [...before.matchAll(/\/\*\*([\s\S]*?)\*\//g)];
  const last = blocks[blocks.length - 1];
  // a `;` or `}` between the block and the extend means the block documents
  // that statement, not the class
  const header = last && !/[;}]/.test(before.slice(last.index + last[0].length))
    ? last[1]
    : '';
  return {
    since: sinceOf(header) ?? null,
    deprecated: deprecationOf(header),
  };
}

/** `<Ident>.extend("full.Name"` hits, anchored on the LITERAL `.extend(` and
 *  reading the identifier backwards from it. The obvious spelling —
 *  `(\w+)\.extend\(` — has no anchor, so the engine restarts inside every
 *  word of every file: that one regex was 167 of the generator's 172 seconds
 *  (profiled 2026-08-04). This form is linear and took the run to seconds. */
function extendHits(src) {
  const hits = [];
  /* A dotted identifier, not `[\w.]+`: mvc/Controller.js builds an error
   * message containing `Controller.extend("...")`, and `...` landed in the
   * snapshot as a control. */
  const re = /\.extend\(\s*["'](\w+(?:\.\w+)*)["']/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    /* Not a comment. The JSDoc of Control, Element, UIComponent and a dozen
     * more carries `@example` code that defines `sap.mylib.MyControl`,
     * `my.Component`, `myapp.views.MainView` - 18 hits, 13 names - and every
     * one of them was harvested as a real class with no parent.
     *
     * Decided by the LINE, not by a scanner: every line of a JSDoc block opens
     * with `*`, a line comment with `//`, and no statement that defines a
     * class can start with either. A scanner that tracks strings to find the
     * comments has to get regex literals right too, and the one in
     * ExportTypeCSV (`/[\r\n"\t;,]/`) opened a phantom string that swallowed
     * the real class - the failure this heuristic cannot have: at worst a
     * commented-out class is kept, which is what happened before. */
    const line = src.slice(src.lastIndexOf('\n', m.index) + 1, m.index);
    if (/^\s*(?:\*|\/\/)/.test(line)) continue;
    let start = m.index;
    while (start > 0 && /\w/.test(src[start - 1])) start--;
    if (start === m.index) continue; // nothing to the left that could hold the class
    hits.push({ index: start, ident: src.slice(start, m.index), name: m[1] });
  }
  return hits;
}

/** The `sap.ui.define([deps], factory)` header: the dependency paths and the
 *  factory's parameter names, positionally paired. Null when the module has
 *  no such header (a bundle, a `sap.ui.define(function () {…})` with no deps).
 *
 *  Comments go first, and that is most of what this function is for. The
 *  old reader took the first `function (` of the FILE and split its parameter
 *  list on commas: an arrow factory (`], (BasePanel, Label, …) => {`, all 27
 *  sap.m.p13n modules and integration's Paginator) made it read some later
 *  callback instead, a comment inside the list (MonthPicker, MonthsRow,
 *  TimesRow, SinglePlanningCalendarMonthGrid) or a commented-out tail
 *  (DragDropBase comments two of its dependencies out of the list) broke the
 *  pairing - and every one of those 33 classes came out with `parent: null`,
 *  which the property gate
 *  reads as "a root class that inherits nothing": every inherited property an
 *  unknown-property, every "is a Control" test false. MockServer writes
 *  `sap.ui\n\t.define(`, hence the whitespace between the tokens. */
function defineHeader(src) {
  // the header sits at the top of the module, after the licence block; 20 KB
  // leaves room for p13n's longest dependency list with its comments
  const head = stripComments(src.slice(0, 20000));
  const m = head.match(new RegExp(String.raw`\bsap\.ui\s*\.\s*define\s*\(\s*\[([^\]]*)\]\s*,\s*`
    + String.raw`(?:(?:async\s+)?function\s*\w*\s*\(([^)]*)\)|(?:async\s*)?\(([^)]*)\)\s*=>|(\w+)\s*=>)`));
  if (!m) return null;
  return {
    deps: [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]),
    params: (m[2] ?? m[3] ?? m[4] ?? '').split(',').map((p) => p.trim()).filter(Boolean),
  };
}

/** `ident -> full class name` for a module: the factory parameter that holds
 *  a dependency, or a class the SAME file defines (LocaleData.js declares
 *  `var LocaleData = BaseObject.extend(…)` and then
 *  `LocaleData.extend("sap.ui.core.CustomLocaleData", …)`; the receiver is
 *  not a dependency, it is the class two hundred lines up). */
function parentResolver(src, base) {
  const header = defineHeader(src);
  const local = new Map();
  for (const m of src.matchAll(/\b(\w+)\s*=\s*\w+\.extend\(\s*["'](\w+(?:\.\w+)*)["']/g)) {
    if (!local.has(m[1])) local.set(m[1], m[2]);
  }
  return (ident) => {
    if (!ident) return null;
    const i = header ? header.params.indexOf(ident) : -1;
    if (i >= 0 && header.deps[i]) return dotted(header.deps[i], base);
    return local.get(ident) ?? null;
  };
}

/** Every class a file defines - a source file can hold several
 *  (HeaderContainer.js defines HeaderContainerItemContainer AND
 *  HeaderContainer), and taking only the first loses the rest. */
function parseControls(file, base) {
  return parseControlSource(fs.readFileSync(file, 'utf8'), base);
}

function parseControlSource(src, base) {
  const hits = extendHits(src);
  if (!hits.length) return [];

  // dependency -> parent resolution is file-wide (the sap.ui.define header)
  const parentOf = parentResolver(src, base);

  /* Which local variable holds each class (`var ColorPicker =
   * Control.extend(…)`), and where its `<Own>.prototype.<m> = function`
   * bodies are. In a file that defines more than one class, a method is
   * written wherever the author put it: ColorPicker.js defines the private
   * _ColorPickerBox in the middle and the ColorPicker's own
   * `_updateColorStringProperty` - the one fireChange( ) - after it, so the
   * region "from this extend to the next" lent ColorPicker's fire call to
   * the box and lost `colorString` for the picker. */
  const owner = hits.map((hit) => /(\w+)\s*=\s*$/.exec(src.slice(src.lastIndexOf('\n', hit.index) + 1, hit.index))?.[1] ?? null);
  const spansOf = (ident) => {
    const spans = [];
    if (!ident) return spans;
    for (const m of src.matchAll(new RegExp(String.raw`\b${rxEscape(ident)}\.prototype\.\w+\s*=\s*function\b[^{]*\{`, 'g'))) {
      const body = braceBody(src, m.index + m[0].length - 1);
      spans.push([m.index, m.index + m[0].length + body.length + 1]);
    }
    return spans;
  };
  const spans = hits.length > 1 ? owner.map(spansOf) : hits.map(() => []);

  return hits.map((hit, ix) => {
    // the class's own metadata block: the first one after its extend call,
    // bounded by where the next class starts
    const from = hit.index;
    const to = hits[ix + 1]?.index ?? src.length;
    let region = src.slice(from, to);
    if (hits.length > 1) {
      // another class's methods out, this class's methods from elsewhere in
      for (const [j, list] of spans.entries()) {
        if (j === ix || owner[j] === owner[ix]) continue;
        for (const [a, b] of list) {
          if (a >= from && b <= to) region = region.slice(0, a - from) + ' '.repeat(b - a) + region.slice(b - from);
        }
      }
      const elsewhere = spans[ix].filter(([a, b]) => a < from || b > to).map(([a, b]) => src.slice(a, b));
      if (elsewhere.length) region += `\n${elsewhere.join('\n')}`;
    }
    const metaAt = region.search(/\bmetadata\s*:\s*\{/);
    const meta = metaAt >= 0 ? braceBody(region, region.indexOf('{', metaAt)) : '';
    return parseClass(src, region, meta, hit.name, parentOf(hit.ident));
  });
}

function parseClass(src, region, meta, name, parent) {

  const properties = declarations(section(meta, 'properties'), 'properties');
  const aggregations = declarations(section(meta, 'aggregations'), 'aggregations');
  const associations = declarations(section(meta, 'associations'), 'associations');
  const events = declarations(section(meta, 'events'), 'events');
  const defaultAggregation = meta.match(/defaultAggregation\s*:\s*["'](\w+)["']/)?.[1] ?? null;
  const interfaces = [];
  const ifaceBlock = meta.match(/interfaces\s*:\s*\[([^\]]*)\]/);
  if (ifaceBlock) {
    interfaces.push(...[...ifaceBlock[1].matchAll(/["']([\w.]+)["']/g)].map((m) => m[1]));
  }

  /* Setters that THROW, and the classes that widen an aggregation's declared
   * type — two facts a metadata block cannot state, both of which decide a
   * verdict the declared type alone gets wrong.
   *
   * A hand-written `set<Property>` that throws makes the property's DOMAIN
   * narrower than its type: `RecurringCalendarAppointment.recurrencePattern`
   * is declared `int` and refuses anything below 1. An unfilled ABAP `TYPE i`
   * serializes as `0`, `ManagedObject.updateProperty` rethrows anything that
   * is not a FormatException, and the whole render dies — which is a user
   * report, not a hypothesis.
   *
   * A class that overrides the GENERIC `addAggregation` handles insertion
   * itself, so what its metadata declares is not what it accepts:
   * `ObjectPageSubSection` declares `blocks` as `sap.ui.core.Control` and its
   * override explicitly unpacks an `ObjectPageLazyLoader`, which is an
   * Element. By the metadata alone the demo kit's own view is invalid. */
  for (const m of region.matchAll(/\bprototype\.set([A-Z]\w*)\s*=\s*function\s*\(\s*(\w+)[^)]*\)\s*\{/g)) {
    const body = stripComments(braceBody(region, m.index + m[0].length - 1));
    const prop = m[1][0].toLowerCase() + m[1].slice(1);
    /* The ENUMS a `string` property's setter accepts, when the metadata
     * cannot say them. `sap.m.ObjectStatus.state` is declared `string`
     * because its setter takes a value of ValueState OR IndicationColor, and
     * `sap.m.ListItemBase.highlight` one of MessageType or IndicationColor:
     *
     *   } else if (!DataType.getType("sap.ui.core.ValueState").isValid(sValue)
     *       && !DataType.getType("sap.ui.core.IndicationColor").isValid(sValue)) {
     *     throw new Error(…);
     *
     * Anything else - `""` included, which is what an unfilled ABAP field
     * sends - throws, and ManagedObject rethrows it out of the binding update:
     * the view dies. Recorded from that shape, not from a list: a negated
     * `DataType.getType("<type>").isValid(<the setter's own parameter>)` in a
     * body that throws. Only on a property declared `string` - an enum-typed
     * one says its enum itself. The types are kept as the setter names them;
     * a reader judges the property only when every one is an enum it knows.
     * A class that validates in an overridden `validateProperty` rather than
     * in the setter (sap.ui.table.RowSettings.highlight) is not read. */
    if (properties[prop]?.type === 'string' && /\bthrow\b/.test(body)) {
      const types = [...body.matchAll(new RegExp(String.raw`!\s*DataType\s*\.\s*getType\s*\(\s*["']([\w.]+)["']\s*\)\s*\.\s*isValid\s*\(\s*${rxEscape(m[2])}\s*\)`, 'g'))]
        .map((t) => t[1]);
      if (types.length) properties[prop].setterEnums = [...new Set(types)];
    }
    /* A LOWER BOUND, not merely "this setter throws somewhere".
     *
     * The bare fact is far too coarse to act on: `MonthPicker.setMonth` throws
     * in a nested callback while 0 (January) is perfectly legal, and
     * `TimesRow.setIntervalMinutes` guards `>= 720` and `1440 % iMinutes`,
     * where 0 makes the modulo NaN and throws nothing. Both would have been
     * reported for the initial value, which is a finding on correct code.
     *
     * What IS actionable is the guard shape the defect actually has: an
     * opening `if (<param> < N) throw`, which is what makes the ABAP initial 0
     * illegal. `<= N` is the same statement one off. Only that is recorded,
     * and only when the guard names the setter's own parameter. */
    const guard = body.match(new RegExp(`\\bif\\s*\\(\\s*${rxEscape(m[2])}\\s*<(=?)\\s*(-?\\d+)\\s*\\)\\s*\\{?\\s*(?:\\r?\\n\\s*)?throw\\b`));
    if (!guard) continue;
    const min = Number(guard[2]) + (guard[1] === '=' ? 1 : 0);
    if (properties[prop]) properties[prop].setterMin = min;
  }
  /* An override of the generic addAggregation( ) - but only one that DECIDES
   * something. Ten of the sixteen in OpenUI5 1.154 do their bookkeeping
   * and hand the call on to the class they inherit from, where
   * validateAggregation( ) throws as it always did: sap.m.Select invalidates,
   * sap.ui.table.Table suppresses an invalidation, sap.m.Popover sets a flag.
   * Flagged all the same, a sap.m.Column in a sap.ui.table.Table and a
   * StandardListItem in a Select were "not judged", and only the render gate
   * said that UI5 refuses them. See passesAddAggregationOn( ). */
  const widensAggregation = /\bprototype\.addAggregation\s*=\s*function\b/.test(region)
    && !passesAddAggregationOn(region);

  /* What the class actually passes to `fire<Event>({ … })`, added to the
   * event's declared parameters. The metadata block is the documentation and
   * the fire call is the truth, and the two disagree: QuickSort declares
   * `key` and `sortOrder` on `change` and fires `{ item: oItem }`, so an app
   * reading `$parameters>/item` - the only thing the event carries - was an
   * unknown-event-parameter. Additive only, and only for an event whose
   * metadata declares parameters at all: an event declaring none may fire a
   * computed object the reader cannot see, and a list that started empty
   * would turn every read of it into a finding. */
  /* And where a fire call hands over an object the class does not spell -
   * a variable, a call, a spread inside the literal - the parameters the
   * event carries are not knowable from the class at all: ColorPickerPopover
   * re-fires its inner ColorPicker's `oEvent.getParameters( )` (`colorString`
   * among them, which its own metadata block never names), and
   * `$parameters>/colorString` on it was an unknown-event-parameter. Such an
   * event is flagged `paramsOpen: true`: the list holds what is known to be
   * there, it is not all there is. Inheriting the inner control's list would
   * need the event object traced to the control that fired it, through a
   * stored copy (`_oLastChangeCPParams`) - a guess, so the flag is the exact
   * statement. A call with no argument fires no parameters and opens nothing,
   * and neither does a `fire<Event>` override handing its own argument on
   * (Select's `fireChange( mParameters )` -> `fireEvent( "change",
   * mParameters )`): its callers are fire calls of their own, read here.
   * A local object the function builds itself is read like the literal it
   * is (SearchField's `mParams`, a literal plus `mParams.escPressed = true`),
   * as long as nothing else in that function touches it (localKeys). */
  const code = stripComments(region);
  for (const [event, decl] of Object.entries(events)) {
    if (!decl.params) continue;
    const cap = event[0].toUpperCase() + event.slice(1);
    const fireRe = new RegExp(String.raw`\bfire(?:${rxEscape(cap)}\s*\(|Event\s*\(\s*["']${rxEscape(event)}["']\s*,)\s*\{`, 'g');
    for (const m of region.matchAll(fireRe)) {
      const body = braceBody(region, m.index + m[0].length - 1);
      for (const key of literalKeys(body)) {
        if (!(key in decl.params)) decl.params[key] = { fired: true };
      }
    }
    const forwards = [];
    for (const o of code.matchAll(new RegExp(String.raw`\bprototype\.fire${rxEscape(cap)}\s*=\s*function\s*\(\s*(\w+)[^)]*\)\s*\{`, 'g'))) {
      const open = o.index + o[0].length - 1;
      forwards.push({ from: open, to: open + braceBody(code, open).length + 1, param: o[1] });
    }
    const anyRe = new RegExp(String.raw`\bfire(?:${rxEscape(cap)}\s*\(|Event\s*\(\s*["']${rxEscape(event)}["']\s*(?:,|(?=\))))\s*`, 'g');
    for (const m of code.matchAll(anyRe)) {
      const at = m.index + m[0].length;
      const next = code[at];
      if (next === ')') continue;
      const arg = /^([A-Za-z_$][\w$]*)\s*[,)]/.exec(code.slice(at))?.[1];
      if (forwards.some((f) => f.param === arg && at > f.from && at < f.to)) continue;
      if (next === '{' && !literalSpreads(braceBody(code, at))) continue;
      const keys = arg && arg !== 'this' ? localKeys(code, at, arg) : null;
      if (!keys) { decl.paramsOpen = true; continue; }
      for (const key of keys) {
        if (!(key in decl.params)) decl.params[key] = { fired: true };
      }
    }
  }

  /* Flat `member -> @since` for the floor check - the DECLARED members only.
   * It used to be topped up from every `@since` JSDoc block in the class
   * region, which is how event PARAMETERS got in: SinglePlanningCalendar's
   * `appointmentSelect` carries an `appointments` parameter @since 1.67.0,
   * the `appointments` aggregation carries no @since, and the flat map made
   * the aggregation 1.67.0 too. 75 more entries named no member of the class
   * at all, so a typo that happened to hit a parameter name would have been
   * reported as too new rather than as unknown. A parameter's @since lives
   * under its event's `params`, and only there. */
  const members = {};
  for (const set of [properties, aggregations, associations, events]) {
    for (const [k, v] of Object.entries(set)) if (v.since) members[k] = v.since;
  }

  return {
    name, parent, members, properties, aggregations, associations, events,
    defaultAggregation, interfaces,
    ...(widensAggregation ? { widensAggregation: true } : {}),
    ...classMeta(src, name),
  };
}

const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

/** Whether a class's `prototype.addAggregation = function (name, object, …)`
 *  hands EVERY call on to an inherited addAggregation( ) with the same name
 *  and object - so that the inherited validation still decides what the
 *  aggregation takes. True when
 *    - a statement at the top level of the body is such a call
 *      (`X.prototype.addAggregation.apply(this, arguments)`, `.call(this,
 *      name, object, …)` or `.apply(this, [name, object, …])`), and
 *    - every `return` before it is one too (sap.ui.table.Table returns early
 *      for one aggregation - through the same call).
 *  Anything else stays an override that decides for itself: a forward to an
 *  inner control (`this._getControl().addAggregation(…)`, `_callSuperMethod`),
 *  a branch on what the object IS (ObjectPageSubSection), a body that never
 *  calls up (ShareMenu). A wrong "passes on" would bring a false
 *  invalid-aggregation-child, so the shape has to be exactly this. */
function passesAddAggregationOn(region) {
  const src = stripComments(region);
  const head = /\bprototype\.addAggregation\s*=\s*function\s*\(([^)]*)\)\s*\{/.exec(src);
  if (!head) return false;
  const [name, object] = head[1].split(',').map((x) => x.trim());
  if (!name || !object) return false;
  // strings blanked first: a brace or a `return` inside one is text
  const code = src.slice(head.index + head[0].length)
    .replace(/(["'`])(?:\\[\s\S]|(?!\1)[^\\\n])*\1/g, (str) => str[0] + ' '.repeat(str.length - 2) + str[0]);
  // the body: up to the brace that closes the function
  let depth = 1;
  let end = 0;
  for (; end < code.length && depth > 0; end++) depth += code[end] === '{' ? 1 : code[end] === '}' ? -1 : 0;
  const body = code.slice(0, end - 1);
  const args = `${rxEscape(name)}\\s*,\\s*${rxEscape(object)}\\b[^()\\[\\]]*`;
  const up = new RegExp(String.raw`[\w.$]+\.prototype\.addAggregation\.(?:apply\s*\(\s*this\s*,\s*(?:arguments|\[\s*${args}(?:\([^()]*\)[^()\[\]]*)*\])|call\s*\(\s*this\s*,\s*${args})\s*\)`, 'g');
  // the first such call at the top level of the body
  let first = -1;
  for (let m; (m = up.exec(body)) && first < 0;) {
    let d = 0;
    for (let i = 0; i < m.index; i++) d += body[i] === '{' ? 1 : body[i] === '}' ? -1 : 0;
    if (d === 0) first = m.index;
  }
  if (first < 0) return false;
  // every return before it goes through the same call
  for (const r of body.matchAll(/\breturn\b\s*([^;]*);?/g)) {
    if (r.index > first) break;
    up.lastIndex = 0;
    const call = up.exec(r[1]);
    if (!call || call.index !== 0) return false;
  }
  return true;
}

/** The top-level keys of an object literal body: `a: 1, "b": x, c, ...rest`
 *  gives a, b, c - a shorthand property is a key too, a spread and a computed
 *  key are not (nothing to name). Nested literals and calls are skipped. */
function literalKeys(body) {
  const keys = [];
  let depth = 0;
  let atKey = true;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (depth === 0 && atKey && /[\w"']/.test(c)) {
      const m = /^(["']?)(\w+)\1\s*(?::|,|$)/.exec(body.slice(i));
      atKey = false;
      if (m) { keys.push(m[2]); i += m[1].length * 2 + m[2].length - 1; continue; }
    }
    const skipped = skipTrivia(body, i);
    if (skipped !== i) { i = skipped - 1; continue; }
    if (c === '{' || c === '[' || c === '(') depth++;
    else if (c === '}' || c === ']' || c === ')') depth--;
    else if (depth === 0 && c === ',') atKey = true;
    else if (depth === 0 && atKey && /\S/.test(c)) atKey = false;
  }
  return keys;
}

/** The keys a fire call's bare-identifier argument is known to carry: the
 *  object literals assigned to it and its `name.key =` writes, inside the
 *  innermost `function` around the call - or null when anything else there
 *  touches it: a parameter of that function, another kind of assignment, a
 *  call it is handed to (`Object.defineProperty( mParams, … )`,
 *  `jQuery.extend( mParams, … )`), an index write, a method call on it, a
 *  spread in its literal. Handing it to another fire call is a read. */
function localKeys(code, at, ident) {
  let fn = null;
  for (const m of code.matchAll(/\bfunction\b\s*[\w$]*\s*\(([^)]*)\)\s*\{/g)) {
    const open = m.index + m[0].length - 1;
    if (open > at) break;
    const end = open + braceBody(code, open).length + 1;
    if (end > at) fn = { open, end, params: m[1] };
  }
  if (!fn || fn.params.split(',').some((p) => p.trim() === ident)) return null;
  const body = code.slice(fn.open + 1, fn.end - 1);
  const keys = [];
  const re = new RegExp(String.raw`(?<![\w$.])${rxEscape(ident)}(?![\w$])`, 'g');
  for (const m of body.matchAll(re)) {
    const before = body.slice(0, m.index);
    const after = body.slice(m.index + ident.length);
    if (/\bfire\w*\s*\(\s*$|\bfireEvent\s*\(\s*["'][\w$]+["']\s*,\s*$/.test(before) && /^\s*[,)]/.test(after)) continue;
    const lit = /^\s*=(?!=)\s*\{/.exec(after);
    if (lit) {
      const literal = braceBody(body, m.index + ident.length + lit[0].length - 1);
      if (literalSpreads(literal)) return null;
      keys.push(...literalKeys(literal));
      continue;
    }
    if (/\b(?:var|let|const)\s+$/.test(before) && /^\s*;/.test(after)) continue;
    const write = /^\s*\.\s*([\w$]+)\s*=(?!=)/.exec(after);
    if (write) { keys.push(write[1]); continue; }
    if (/^\s*\.\s*[\w$]+(?!\s*\()/.test(after)) continue;
    return null;
  }
  return keys;
}

/** Whether an object literal body spreads another object at its top level
 *  (`{ a: 1, ...mRest }`) - keys the literal does not name. */
function literalSpreads(body) {
  let depth = 0;
  for (let i = 0; i < body.length; i++) {
    const skipped = skipTrivia(body, i);
    if (skipped !== i) { i = skipped - 1; continue; }
    const c = body[i];
    if (c === '{' || c === '[' || c === '(') depth++;
    else if (c === '}' || c === ']' || c === ')') depth--;
    else if (depth === 0 && body.startsWith('...', i)) return true;
  }
  return false;
}

/** `Key: "Value"` pairs of an object literal body - the RUNTIME values of the
 *  enum, which is what `isValid( )` tests and therefore what a setter and a
 *  bound value must carry. NOT what an XML view writes where the two differ:
 *  see enumKeys below. */
function enumValues(body) {
  const values = [...stripComments(body).matchAll(/["']?(\w+)["']?\s*:\s*["']([^"']*)["']/g)].map((v) => v[2]);
  return [...new Set(values)].filter(Boolean);
}

/** The XML-view spelling of the values whose KEY differs from them, as
 *  `{ "<runtime value>": "<key>" }` - and nothing at all for the overwhelming
 *  majority of enums, where the two are the same string.
 *
 *  UI5 enums are `{ Key: "Value" }` maps and the two spellings are NOT
 *  interchangeable; which one is right depends on how the value reaches the
 *  control:
 *
 *    XMLTemplateProcessor   parseValue( ) first, KEY -> value, then isValid( )
 *                           -> an attribute must be written as the KEY
 *    setProperty / binding  validateProperty -> isValid( ) alone, no parse
 *                           -> a setter argument must be the VALUE
 *
 *  and `isValid( )` is keyed by VALUE (`DataType.createEnumType`: mValues[
 *  sValue] = sName). So for `CalendarIntervalType.OneMonth = "One Month"` an
 *  XML view that writes the value gets `undefined` back from parseValue( ),
 *  an error in the log and the property's DEFAULT - while the key, which the
 *  demo kit has shipped for years, is the spelling that works.
 *
 *  Additive, like enumSince: a snapshot without this section simply judges
 *  every enum as if key and value matched, which is what it did before. */
function enumKeysOf(body) {
  const out = {};
  for (const m of stripComments(body).matchAll(/["']?(\w+)["']?\s*:\s*["']([^"']*)["']/g)) {
    const [, key, value] = m;
    if (value && key !== value && out[value] === undefined) out[value] = key;
  }
  return out;
}

/** Per-VALUE @since from the enum body's JSDoc blocks — `ButtonType.Critical`
 *  is @since 1.73 while the type itself predates version tracking, and the
 *  member-level gate can never see that. Only values that carry one appear. */
function enumSinces(body, deprecations = null) {
  const out = {};
  let doc = '';
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '/' && body[i + 1] === '*') {
      const end = body.indexOf('*/', i + 2);
      doc = body.slice(i, end < 0 ? body.length : end);
      i = (end < 0 ? body.length : end + 2) - 1;
      continue;
    }
    const m = /^["']?(\w+)["']?\s*:\s*["']([^"']*)["']/.exec(body.slice(i, i + 200));
    if (m) {
      const since = sinceOf(doc);
      if (since && m[2] && out[m[2]] === undefined) out[m[2]] = since;
      // keyed by the KEY: `Post: "POST"` is deprecated where `POST: "POST"` is not
      const dep = deprecations && m[2] ? deprecationOf(doc) : null;
      if (dep && deprecations[m[1]] === undefined) deprecations[m[1]] = dep;
      doc = '';
      i += m[0].length - 1;
    }
  }
  return out;
}

/** Every `Key: "Value"` entry of an enum body with the JSDoc block above it:
 *  `{ key, value, since, deprecated }` in source order. */
function enumEntries(body) {
  const out = [];
  let doc = '';
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '/' && body[i + 1] === '*') {
      const end = body.indexOf('*/', i + 2);
      doc = body.slice(i, end < 0 ? body.length : end);
      i = (end < 0 ? body.length : end + 2) - 1;
      continue;
    }
    const m = /^["']?(\w+)["']?\s*:\s*["']([^"']*)["']/.exec(body.slice(i, i + 200));
    if (m) {
      if (m[2]) out.push({ key: m[1], value: m[2], since: sinceOf(doc), deprecated: deprecationOf(doc) });
      doc = '';
      i += m[0].length - 1;
    }
  }
  return out;
}

/** The keys of every value that has MORE than one key, as `{ "<key>":
 *  { value, since? } }` - nothing for an enum whose values have one key each,
 *  which is all of them but a handful.
 *
 *  `enumKeys` names ONE key per value (the first that differs from it), and
 *  that is not enough where an enum renamed a key and kept the old one as a
 *  deprecated alias: sap.ui.unified.FileUploaderHttpRequestMethod has
 *  `Post: "POST"` and, later, `POST: "POST"` with Post deprecated "use POST
 *  instead". enumKeys says the view writes `Post` - so `POST`, the current
 *  key, was refused as the enum VALUE while `Post` was reported deprecated,
 *  and no spelling was clean. This lists both keys, and when each came:
 *
 *    since   the key's own @since; else, for a key that is not deprecated
 *            beside a sibling that is, the release of that deprecation - the
 *            release the JSDoc sends the reader to this key (it names no
 *            other: the new key carries no @since of its own). Absent: the
 *            key is as old as the enum.
 *
 *  Measured against the OpenUI5 packages, the inference can be early: the
 *  JSDoc deprecates Post "since 1.145.0", the POST key ships from 1.146.0
 *  (1.145.0-1.145.3 have Post and Put only). The snapshot has one release's
 *  sources and no other date to read; taking the deprecation's release keeps
 *  "the key the deprecation points to exists wherever the deprecation is
 *  reported", which is what a suggestion needs. */
const cmpRelease = (a, b) => {
  const x = a.split('.').map(Number); const y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};
function enumAliasesOf(body) {
  const byValue = new Map();
  for (const e of enumEntries(body)) {
    if (!byValue.has(e.value)) byValue.set(e.value, []);
    byValue.get(e.value).push(e);
  }
  const out = {};
  for (const [value, keys] of byValue) {
    if (keys.length < 2) continue;
    const retired = keys.map((k) => k.deprecated?.since).filter(Boolean).sort(cmpRelease);
    for (const k of keys) {
      const since = k.since ?? (!k.deprecated && retired.length ? retired[0] : null);
      out[k.key] = since ? { value, since } : { value };
    }
  }
  return out;
}

/** Per-KEY @deprecated from the enum body's JSDoc blocks, as `{ "<key>":
 *  { since, text } }` - keyed by what an XML view writes (the key; the two
 *  differ where an enum keeps an old spelling of a value, as
 *  sap.ui.unified.FileUploaderHttpRequestMethod.Post beside POST).
 *  `sap.m.InputType.Date` is deprecated since 1.9.1
 *  while the type is not, so neither control-deprecated nor member-deprecated
 *  could see it. Read by the same walk as the @since; only values that carry
 *  one appear. */
function enumDeprecations(body) {
  const out = {};
  enumSinces(body, out);
  return out;
}

/** Enum values from a library.js: `thisLib.Name = { Key: "Value" }`.
 *
 *  The name may be DOTTED. A library groups part of its enums under a
 *  sub-namespace object it creates first (`thisLib.aria = thisLib.aria || {}`)
 *  and then writes `thisLib.aria.HasPopup = { … }`. UI5 registers those with
 *  `DataType.registerEnum("sap.ui.core.aria.HasPopup", …)` exactly like the
 *  flat ones, so `validateProperty` is every bit as strict about them — but a
 *  single-segment pattern here does not see them, and a type the snapshot has
 *  no entry for is a type no rule can judge. That is what hid
 *  `ariaHasPopup` (and 15 more) from `invalid-property-value` and from
 *  `enum-field-unset-on-insert`. */
function parseLibraryEnums(file, lib) {
  const src = fs.readFileSync(file, 'utf8');
  const out = {};
  const sinces = {};
  const keys = {};
  const deprecations = {};
  const aliases = {};
  for (const m of src.matchAll(/thisLib\.((?:\w+\.)*\w+)\s*=\s*\{/g)) {
    const body = braceBody(src, src.indexOf('{', m.index + m[0].length - 1));
    const values = enumValues(body);
    if (!values.length) continue;
    out[`${lib}.${m[1]}`] = values;
    const s = enumSinces(body);
    if (Object.keys(s).length) sinces[`${lib}.${m[1]}`] = s;
    const d = enumDeprecations(body);
    if (Object.keys(d).length) deprecations[`${lib}.${m[1]}`] = d;
    const k = enumKeysOf(body);
    if (Object.keys(k).length) keys[`${lib}.${m[1]}`] = k;
    const a = enumAliasesOf(body);
    if (Object.keys(a).length) aliases[`${lib}.${m[1]}`] = a;
  }
  return { values: out, sinces, keys, deprecations, aliases };
}

/** Enums declared in their own module:
 *    const Name = { Key: "Value" }; DataType.registerEnum("full.Name", Name)
 *  Also catches `@enum` modules whose object is exported directly, and the
 *  ALIAS registration: `DataType.registerEnum("sap.ui.core.CalendarType",
 *  CalendarType)` where CalendarType is a DEPENDENCY - sap/base/i18n/date/
 *  CalendarType, a module outside every library path - so the values are read
 *  from that module. `sap.ui.core.CalendarType` and
 *  `sap.ui.core.date.CalendarWeekNumbering` are both registered that way, and
 *  until the thirdparty bundle was excluded from the walk its minified copy of
 *  the alias was the only reason either was in the snapshot at all. `base` is
 *  the file's module path, which is what an absolute dependency path resolves
 *  against. */
function parseModuleEnums(file, base) {
  const src = fs.readFileSync(file, 'utf8');
  const out = {};
  const sinces = {};
  const keys = {};
  const deprecations = {};
  const aliases = {};
  let header;
  for (const m of src.matchAll(/DataType\.registerEnum\(\s*["']([\w.]+)["']\s*,\s*(\w+)\s*\)/g)) {
    const [, fullName, ident] = m;
    let body = enumBody(src, ident);
    if (body === null) {
      header ??= defineHeader(src);
      const dep = header?.deps[header.params.indexOf(ident)];
      const depFile = dep && dependencyFile(file, base, dep);
      if (depFile && fs.existsSync(depFile)) {
        const depSrc = fs.readFileSync(depFile, 'utf8');
        // the module's own name for the object, or whatever it returns
        body = enumBody(depSrc, ident) ?? enumBody(depSrc, depSrc.match(/\breturn\s+(\w+)\s*;\s*\}\s*\)\s*;?\s*$/)?.[1]);
      }
    }
    if (body === null) continue;
    const values = enumValues(body);
    if (!values.length) continue;
    out[fullName] = values;
    const s = enumSinces(body);
    if (Object.keys(s).length) sinces[fullName] = s;
    const d = enumDeprecations(body);
    if (Object.keys(d).length) deprecations[fullName] = d;
    const k = enumKeysOf(body);
    if (Object.keys(k).length) keys[fullName] = k;
    const a = enumAliasesOf(body);
    if (Object.keys(a).length) aliases[fullName] = a;
  }
  return { values: out, sinces, keys, deprecations, aliases };
}

/** The string-based DataTypes whose `isValid( )` is ONE regular expression -
 *  `DataType.createType("sap.ui.core.CSSSize", { isValid: function(vValue) {
 *  return /^(auto|inherit|…)$/.test(vValue); } }, DataType.getType("string"))`
 *  - as `{ "<type>": "<regex source>" }`.
 *
 *  That regex is the whole of what UI5 checks when a property of the type is
 *  set: `ManagedObject.validateProperty( )` throws for a value it refuses, and
 *  in an XML view that throw takes the view down (`invalid-css-value`). Only
 *  the single-test shape is taken: a body that does more than one test
 *  (`sap.m.ValueCSSColor` tries an enum first, the cssgrid types parse) is
 *  something this table cannot express, and a type it does not carry is a
 *  type no rule judges - the tolerable direction. A regex that does not
 *  compile here is dropped for the same reason. */
function typePatternsOf(src) {
  const out = {};
  if (!src.includes('createType(')) return out;
  for (const m of src.matchAll(/DataType\.createType\(\s*["']([\w.]+)["']\s*,\s*\{/g)) {
    const body = braceBody(src, src.indexOf('{', m.index + m[0].length - 1));
    const fn = body.match(/\bisValid\s*:\s*function\s*\(\s*(\w+)\s*\)\s*\{/);
    if (!fn) continue;
    /* whole-line comments only: CSSSize explains above its return why the
     * regex is one literal, and a `//` INSIDE a regex is not a comment */
    const fnBody = braceBody(body, body.indexOf('{', fn.index + fn[0].length - 1))
      .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').trim();
    const rx = fnBody.match(/^return\s+\/(.+)\/([a-z]*)\.test\(\s*(\w+)\s*\)\s*;?$/s);
    if (!rx || rx[3] !== fn[1] || rx[2]) continue;
    try { new RegExp(rx[1]); } catch { continue; }
    out[m[1]] = rx[1];
  }
  return out;
}

/* The model TYPES a binding info can name - `type: 'sap.ui.model.type.Date'`,
 * or a core:require of `sap/ui/model/type/Date`. They are classes like the
 * controls, but no control derives from them and no library path holds them
 * (`sap/ui/model` sits beside `sap/ui/core` in the sap.ui.core package), so
 * the walk above never reaches them; these two directories are read for them
 * alone. What is recorded is the class name and, where its JSDoc carries one,
 * the release it arrived in - every name a binding may write, and nothing a
 * binding cannot (`unknown-binding-type`, `binding-type-too-new`). */
const MODEL_TYPE_DIRS = ['sap/ui/model/type', 'sap/ui/model/odata/type'];

function parseModelTypes(file, base) {
  const src = fs.readFileSync(file, 'utf8');
  const own = `${base}/${path.basename(file, '.js')}`.replace(/\//g, '.');
  const out = {};
  for (const hit of extendHits(src)) {
    // the class the module IS, not an example or a helper it defines
    if (hit.name !== own) continue;
    const { since, deprecated } = classMeta(src, hit.name);
    const entry = {};
    if (since) entry.since = since;
    if (deprecated) entry.deprecated = deprecated;
    out[hit.name] = entry;
  }
  return out;
}

/** The body of `var|const|let <ident> = { … }` in a source, or null. */
function enumBody(src, ident) {
  if (!ident) return null;
  const decl = src.match(new RegExp(`(?:var|const|let)\\s+${rxEscape(ident)}\\s*=\\s*\\{`));
  return decl ? braceBody(src, src.indexOf('{', decl.index + decl[0].length - 1)) : null;
}

/** The file a sap.ui.define dependency names, seen from the module naming it:
 *  `./Foo` beside it, `sap/base/i18n/date/Foo` under the package's src root,
 *  which is `base` levels above the file. */
function dependencyFile(file, base, dep) {
  const dir = path.dirname(file);
  if (dep.startsWith('.')) return path.join(dir, `${dep}.js`);
  const up = base.split('/').filter(Boolean).map(() => '..');
  return `${path.join(dir, ...up, ...dep.split('/'))}.js`;
}

/** The snapshot entry of one parsed class - what the walk and `--parse` both
 *  write, so a test of the one is a test of the other. */
function controlEntry(c) {
  const entry = { parent: c.parent, members: c.members };
  if (c.since) entry.since = c.since;
  if (c.deprecated) entry.deprecated = c.deprecated;
  if (Object.keys(c.properties).length) entry.properties = c.properties;
  if (Object.keys(c.aggregations).length) entry.aggregations = c.aggregations;
  if (Object.keys(c.associations).length) entry.associations = c.associations;
  if (Object.keys(c.events).length) entry.events = c.events;
  if (c.defaultAggregation) entry.defaultAggregation = c.defaultAggregation;
  if (c.interfaces.length) entry.interfaces = c.interfaces;
  if (c.widensAggregation) entry.widensAggregation = true;
  return entry;
}

const controls = {};
const enums = {};
const enumSince = {};
const enumKeys = {};
const enumDeprecated = {};
const enumAliases = {};
const typePatterns = {};
const modelTypes = {};
let files = 0;
const takeEnums = ({ values, sinces, keys, deprecations, aliases }) => {
  Object.assign(enums, values);
  Object.assign(enumSince, sinces);
  Object.assign(enumKeys, keys ?? {});
  Object.assign(enumDeprecated, deprecations ?? {});
  Object.assign(enumAliases, aliases ?? {});
};

/* --parse: the given files only, printed rather than written. The parser has
 * no other seam - this script runs on import, on purpose (the NTFS-order test
 * imports it through a wrapper) - and a unit test of parentOf or of the
 * @deprecated reader wants a synthetic module, not the whole install. */
const parseArg = process.argv.indexOf('--parse');
if (parseArg !== -1) {
  const baseArg = process.argv.indexOf('--base');
  const base = baseArg !== -1 && process.argv[baseArg + 1] ? process.argv[baseArg + 1] : '';
  const given = [];
  for (let i = parseArg + 1; i < process.argv.length; i++) {
    if (process.argv[i] === '--base') { i++; continue; }
    if (!process.argv[i].startsWith('--')) given.push(process.argv[i]);
  }
  if (!given.length) {
    console.error('--parse needs at least one source file');
    process.exit(1);
  }
  for (const file of given) {
    takeEnums(parseModuleEnums(file, base));
    Object.assign(typePatterns, typePatternsOf(fs.readFileSync(file, 'utf8')));
    if (MODEL_TYPE_DIRS.includes(base)) Object.assign(modelTypes, parseModelTypes(file, base));
    for (const c of parseControls(file, base)) controls[c.name] = controlEntry(c);
  }
  process.stdout.write(`${JSON.stringify({ enums, enumSince, enumKeys, enumDeprecated, enumAliases, typePatterns, modelTypes, controls })}\n`);
  process.exit(0);
}

const dirs = libDirs();
if (!dirs.length) {
  console.error('no control sources found - run npm ci, or set OPENUI5_DIR');
  process.exit(1);
}
for (const [base, dir] of dirs) {
  const lib = base.replace(/\//g, '.');
  const libJs = path.join(dir, 'library.js');
  if (fs.existsSync(libJs)) takeEnums(parseLibraryEnums(libJs, lib));

  const acc = [];
  collect(dir, base, acc);
  for (const [file, fileBase] of acc) {
    takeEnums(parseModuleEnums(file, fileBase));
    Object.assign(typePatterns, typePatternsOf(fs.readFileSync(file, 'utf8')));
    for (const c of parseControls(file, fileBase)) {
      controls[c.name] = controlEntry(c);
      files++;
    }
  }
}

for (const libPath of MODEL_TYPE_DIRS) {
  const dir = resolveDir('sap.ui.core', libPath);
  if (!dir) continue;
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort(byName)) {
    if (e.isFile() && e.name.endsWith('.js')) Object.assign(modelTypes, parseModelTypes(path.join(dir, e.name), libPath));
  }
}

/** The UI5 version these sources are - the @openui5 package version, or the
 *  OpenUI5 checkout's version. It bounds what the gate can know. */
function sourceVersion() {
  if (process.env.OPENUI5_DIR) {
    const p = path.join(process.env.OPENUI5_DIR, 'package.json');
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf8')).version ?? null;
  }
  for (const dir of [path.join(ROOT, 'node_modules', '@openui5/sap.m'), resolvedPackage('@openui5/sap.m')]) {
    const pkg = dir && path.join(dir, 'package.json');
    if (pkg && fs.existsSync(pkg)) return JSON.parse(fs.readFileSync(pkg, 'utf8')).version ?? null;
  }
  return null;
}

const ui5Version = sourceVersion();

const text = JSON.stringify({
  note: 'UI5 metadata snapshot: per control parent, @since/@deprecated, interfaces, defaultAggregation and all declared members with types; plus enum values (with per-value @since and @deprecated where the JSDoc carries one, and the XML-view key spelling where it differs from the value, and every key of a value that has more than one, with the release it came); the regex of every DataType whose isValid( ) is one regex test; and the model types a binding can name, with their @since. Generated by scripts/generate-metadata.mjs from the OpenUI5 sources.',
  ui5Version,
  enums,
  enumSince,
  enumKeys,
  enumDeprecated,
  enumAliases,
  typePatterns,
  modelTypes,
  controls,
}) + '\n';

/* Name the difference between the committed snapshot and the freshly generated
 * one, in the order that narrows a cause fastest: version, then the sections
 * that gained or lost keys, then the keys whose value changed, then - when the
 * two carry the SAME keys with the SAME values - the fact that only their
 * ORDER differs, which no diff of the parsed data would ever show.
 *
 * Returns lines to print, never throws: a snapshot too broken to parse still
 * has to produce a message. */
function drift(current, next) {
  const out = [];
  let a;
  try { a = JSON.parse(current); } catch { return ['the committed file is not valid JSON — regenerate it']; }
  const b = JSON.parse(next);

  if (a.ui5Version !== b.ui5Version) {
    out.push(`ui5Version: committed ${a.ui5Version}, generated ${b.ui5Version} — the @openui5 pins moved`);
  }

  const SECTIONS = ['controls', 'enums', 'enumSince', 'enumKeys', 'enumDeprecated', 'enumAliases', 'typePatterns', 'modelTypes'];
  const show = (label, list) => {
    if (!list.length) return;
    out.push(`${label} (${list.length}): ${list.slice(0, 8).join(', ')}${list.length > 8 ? ', …' : ''}`);
  };
  let sameData = a.note === b.note && a.ui5Version === b.ui5Version;
  for (const s of SECTIONS) {
    const ka = Object.keys(a[s] ?? {});
    const kb = Object.keys(b[s] ?? {});
    const sa = new Set(ka);
    const sb = new Set(kb);
    const gone = ka.filter((k) => !sb.has(k));
    const added = kb.filter((k) => !sa.has(k));
    const changed = ka.filter((k) => sb.has(k)
      && JSON.stringify(a[s][k]) !== JSON.stringify(b[s][k]));
    show(`${s}: only in the committed file`, gone);
    show(`${s}: only in the generated one`, added);
    show(`${s}: same key, different value`, changed);
    if (gone.length || added.length || changed.length) sameData = false;
    /* Same keys, same values, different sequence: the walk reached them in
     * another order. That is a property of the FILESYSTEM, not of the sources,
     * and it is the one cause a structural comparison cannot see. */
    if (!gone.length && !added.length && ka.join(' ') !== kb.join(' ')) {
      const at = ka.findIndex((k, i) => k !== kb[i]);
      out.push(`${s}: same ${ka.length} keys, different ORDER — first at index ${at}: `
        + `committed ${JSON.stringify(ka[at])}, generated ${JSON.stringify(kb[at])} `
        + '(a walk-order difference, not a content one)');
    }
  }

  if (!out.length) {
    const at = [...current].findIndex((c, i) => c !== next[i]);
    out.push(sameData
      ? 'the parsed data is identical — the difference is formatting or line endings'
      : 'no structural difference found');
    if (at !== -1) {
      out.push(`first differing character at offset ${at}: `
        + `${JSON.stringify(current.slice(at, at + 40))} vs ${JSON.stringify(next.slice(at, at + 40))}`);
    } else {
      out.push(`same first ${Math.min(current.length, next.length)} characters, then one file ends `
        + `(committed ${current.length}, generated ${next.length})`);
    }
  }
  return out;
}

if (process.argv.includes('--check')) {
  /* The drift gate: a change to this generator without a regenerate used to
   * merge silently (AGENTS.md called that out as the one committed artefact
   * without a check). Same contract as generate-schema --check. Only
   * meaningful against the default OUT with the pinned @openui5 packages —
   * a consumer generating at another version compares apples to oranges. */
  const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (current !== text) {
    console.error('data/properties.json is stale — run: npm run generate-metadata');
    /* And say WHAT drifted. "Stale" alone is enough when you just edited the
     * generator, and useless on a machine you cannot reach: the windows-latest
     * leg added in linter#67 fails this gate on a tree that is byte-identical
     * to the green ubuntu one, and the message named nothing to go on. A
     * missing control is a resolveDir miss; a key-order-only difference is a
     * readdir/walk-order difference. Those want opposite fixes, and this is
     * what tells them apart from the log. */
    for (const line of drift(current, text)) console.error(`  ${line}`);
    process.exit(1);
  }
  console.log('data/properties.json is up to date');
} else {
  fs.writeFileSync(OUT, text);
  const withProps = Object.values(controls).filter((c) => c.properties).length;
  const withAggs = Object.values(controls).filter((c) => c.aggregations).length;
  console.log(
    `properties.json: ${files} controls (${withProps} with properties, ${withAggs} with aggregations), ` +
    `${Object.keys(enums).length} enums (${Object.keys(enumKeys).length} with a key that differs from its value)`
  );
}
