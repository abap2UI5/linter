#!/usr/bin/env node
/*
 * Builds data/abap2ui5-since.json - the abap2UI5 release each name of the
 * client API first shipped in.
 *
 * The linter's mirrors of abap2UI5 (data/abap2ui5-manifest.json and the
 * lists in lib/) are what abap2UI5's `main` holds TODAY. A consumer is not on
 * main: an app on an installation of 1.140.0 that writes
 * `client->cs_event-offline_queue` (added later) passes every rule and does
 * not compile on its system. This file is what lets the gate answer that,
 * given the release the consumer runs (`abap2ui5` in abap2ui5lint.jsonc, or
 * --abap2ui5): rule `abap2ui5-api-too-new`.
 *
 * Source: `src/02/z2ui5_if_client.intf.abap` at every release tag of
 * abap2UI5/abap2UI5 from FIRST up - the components of `cs_event` and the
 * METHODS of the interface, and the IMPORTING parameters a method gained
 * after it came (`nav_app_leave-keep_messages`); and the public statics of
 * z2ui5_cl_ui5_view_builder (`component_path`), dated from the release that
 * brought the builder on, with the IMPORTING parameters a builder method
 * gained after it came (`a-t`). A name's `since` is the first tag that has it; a
 * name already in FIRST is not recorded at all (it means "at or before
 * FIRST", and the rule is silent for it); a name only `main` has so far is
 * recorded as "main". Tags whose file is not at that path
 * end the scan downwards: the interface lived elsewhere before FIRST.
 *
 * Needs network (raw.githubusercontent.com and the tag list over git), so it
 * is not part of `npm test`: the committed file is the contract, and the
 * suite checks its shape.
 *
 * The data file is mirrored into lib/abap2ui5-since.mjs, the way
 * lib/abap2ui5-sets.mjs mirrors the manifest: a browser bundle (the VS Code
 * extension's web build) cannot read a file, and lib/check.mjs reaches the
 * rule. `--module` rewrites the module from the committed data file alone
 * (no network); npm test fails while the two differ.
 *
 *   node scripts/generate-abap2ui5-since.mjs            # data file + module
 *   node scripts/generate-abap2ui5-since.mjs --module   # the module from the data file
 *   node scripts/generate-abap2ui5-since.mjs --check    # compare only
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data', 'abap2ui5-since.json');
const MODULE = path.join(ROOT, 'lib', 'abap2ui5-since.mjs');
const REPO = 'abap2UI5/abap2UI5';
const FILE = 'src/02/z2ui5_if_client.intf.abap';
const FIRST = '1.120.0';
/* the view builder's public statics (component_path( ), 1.151.0): the
 * builder came with 1.143.0, so a tag without the file has none of them and
 * every one is dated by the first tag that has it - no "at or before FIRST" */
const BUILDER = 'src/02/z2ui5_cl_ui5_view_builder.clas.abap';

const cmp = (a, b) => {
  const x = a.split('.').map(Number); const y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};

/* Release tags are `1.148.0`; the `-702` twins are the downport of the same
 * release and carry the same API. Listed when the data file is built, not
 * at import: the suite imports this module, and --module needs no network. */
const releaseTags = () => execFileSync('git', ['ls-remote', '--tags', `https://github.com/${REPO}`], { encoding: 'utf8' })
  .split('\n').map((l) => l.split('refs/tags/')[1]).filter((t) => t && /^\d+\.\d+\.\d+$/.test(t))
  .filter((t) => cmp(t, FIRST) >= 0).sort(cmp);

/* The components of `cs_event` (upper case, as the frontend names them) and
 * the METHODS of the interface (lower case, as a call writes them). Comments
 * are dropped first: the interface's ABAP Doc quotes old names. */
export function readApi(src) {
  const code = src.split('\n').map((l) => (l.trimStart().startsWith('*') ? '' : l.replace(/".*$/, ''))).join('\n');
  const events = new Set();
  const block = code.match(/BEGIN OF cs_event\s*,([\s\S]*?)END OF cs_event/i);
  for (const m of block?.[1].matchAll(/^\s*(\w+)\s+TYPE\b/gim) ?? []) events.add(m[1].toUpperCase());
  const methods = new Set();
  for (const m of code.matchAll(/^\s*METHODS\s+(\w+)/gim)) methods.add(m[1].toLowerCase());
  /* The IMPORTING parameters of each method, as `method-parameter`: a
   * parameter a later release appended (keep_messages on nav_app_leave( ),
   * 1.151.0) does not activate on an older one either. Read token by token -
   * name, TYPE or LIKE, the type, then OPTIONAL / DEFAULT x / PREFERRED
   * PARAMETER x - because a parameter may be NAMED `type`, and a pattern
   * looking for `<name> TYPE` then took the word in front of it (`OPTIONAL`,
   * a default value) for a name. `!name`, VALUE( ) and REFERENCE( ) are
   * unwrapped. A statement ends at the first `.` that closes a line - the
   * interface's defaults hold none. */
  return { events, methods, parameters: importingParameters(code, /^\s*METHODS\s+(\w+)([\s\S]*?)\.\s*$/gim) };
}

/* The IMPORTING parameters of every method a `statements` regex finds (group
 * 1 the method, group 2 the rest of its statement), as `method-parameter`. */
function importingParameters(code, statements) {
  const parameters = new Set();
  for (const m of code.matchAll(statements)) {
    const importing = /\bIMPORTING\b([\s\S]*?)(?=\b(?:EXPORTING|CHANGING|RETURNING|RAISING|EXCEPTIONS)\b|$)/i.exec(m[2]);
    const tokens = importing?.[1].split(/\s+/).filter(Boolean) ?? [];
    for (let i = 0; i < tokens.length;) {
      const word = tokens[i].toUpperCase();
      if (word === 'OPTIONAL') { i += 1; continue; }
      if (word === 'DEFAULT') { i += 2; continue; }
      if (word === 'PREFERRED') { i += 3; continue; }
      if (!/^(?:TYPE|LIKE)$/i.test(tokens[i + 1] ?? '')) { i += 1; continue; }
      const name = /^!?(?:(?:VALUE|REFERENCE)\(!?(\w+)\)|(\w+))$/i.exec(tokens[i]);
      if (name) parameters.add(`${m[1].toLowerCase()}-${(name[1] ?? name[2]).toLowerCase()}`);
      i += 2;
      while (/^(?:REF|TO|STANDARD|SORTED|HASHED|TABLE|LINE|OF)$/i.test(tokens[i] ?? '')) i += 1;
      i += 1; // the type itself
    }
  }
  return parameters;
}

/* The view builder's PUBLIC SECTION, comments dropped first. */
const builderPublic = (src) => {
  const code = src.split('\n').map((l) => (l.trimStart().startsWith('*') ? '' : l.replace(/".*$/, ''))).join('\n');
  return /\bPUBLIC\s+SECTION\b([\s\S]*?)(?=\b(?:PROTECTED|PRIVATE)\s+SECTION\b|\bENDCLASS\b)/i.exec(code)?.[1] ?? '';
};

/* The public CLASS-METHODS of the view builder (lower case, as a call
 * writes them). */
export function readBuilderStatics(src) {
  return new Set([...builderPublic(src).matchAll(/^\s*CLASS-METHODS\s+(\w+)/gim)].map((m) => m[1].toLowerCase()));
}

/* Every public method of the view builder, instance and static, and the
 * IMPORTING parameters of each as `method-parameter`: `a( t = )` came with
 * 1.144.1, a release after the builder's own 1.143.0, and an app passing
 * `t = ` does not activate on 1.143.0 or 1.144.0. */
export function readBuilder(src) {
  const pub = builderPublic(src);
  return {
    methods: new Set([...pub.matchAll(/^\s*(?:CLASS-)?METHODS\s+(\w+)/gim)].map((m) => m[1].toLowerCase())),
    parameters: importingParameters(pub, /^\s*(?:CLASS-)?METHODS\s+(\w+)([\s\S]*?)\.\s*$/gim),
  };
}

/** The module text for a data object - what npm test compares. */
export function moduleText(data) {
  return `/*
 * GENERATED by scripts/generate-abap2ui5-since.mjs from data/abap2ui5-since.json -
 * do not edit. The abap2UI5 release each name of the client API first
 * shipped in (rule abap2ui5-api-too-new); a name absent here is at or before
 * ${data.first}.
 */
export const ABAP2UI5_SINCE = Object.freeze(${JSON.stringify(data, null, 2)});
`;
}

async function main() {
  if (process.argv.includes('--module')) {
    fs.writeFileSync(MODULE, moduleText(JSON.parse(fs.readFileSync(OUT, 'utf8'))));
    console.error(`wrote ${path.relative(process.cwd(), MODULE)}`);
    return;
  }
  const since = { clientEvents: {}, clientMethods: {}, clientParameters: {}, builderStatics: {}, builderParameters: {} };
  const builderMethods = {}; // every public method's first release - only to date its parameters against
  const builder = async (ref, date) => {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${ref}/${BUILDER}`);
    if (res.status === 404) return; // before 1.143.0: no builder
    if (!res.ok) throw new Error(`${ref}: ${BUILDER} answered ${res.status}`);
    const src = await res.text();
    for (const name of readBuilderStatics(src)) if (!(name in since.builderStatics)) since.builderStatics[name] = date;
    const { methods, parameters } = readBuilder(src);
    for (const name of methods) if (!(name in builderMethods)) builderMethods[name] = date;
    for (const p of parameters) if (!(p in since.builderParameters)) since.builderParameters[p] = date;
  };
  let first = null;
  let latest = null;
  for (const tag of releaseTags()) {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/${tag}/${FILE}`);
    if (!res.ok) { console.error(`${tag}: ${res.status} - skipped`); continue; }
    const { events, methods, parameters } = readApi(await res.text());
    if (!first) {
      first = tag;
      for (const e of events) since.clientEvents[e] = null;
      for (const m of methods) since.clientMethods[m] = null;
      for (const p of parameters) since.clientParameters[p] = null;
    } else {
      for (const e of events) if (!(e in since.clientEvents)) since.clientEvents[e] = tag;
      for (const m of methods) if (!(m in since.clientMethods)) since.clientMethods[m] = tag;
      for (const p of parameters) if (!(p in since.clientParameters)) since.clientParameters[p] = tag;
    }
    await builder(tag, tag);
    latest = tag;
    console.error(`${tag}: ${events.size} events, ${methods.size} methods`);
  }
  if (!first) throw new Error('no release tag could be read - network?');
  /* main after the last release: a name there is in no release yet, and an
   * app written against main does not activate on ANY installed release -
   * recorded as "main", newer than every release */
  {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/main/${FILE}`);
    if (res.ok) {
      const { events, methods, parameters } = readApi(await res.text());
      for (const e of events) if (!(e in since.clientEvents)) since.clientEvents[e] = 'main';
      for (const m of methods) if (!(m in since.clientMethods)) since.clientMethods[m] = 'main';
      for (const p of parameters) if (!(p in since.clientParameters)) since.clientParameters[p] = 'main';
    }
    await builder('main', 'main');
  }
  const strip = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v).sort(([a], [b]) => a.localeCompare(b)));
  /* A parameter is recorded only when it came AFTER its method: the
   * parameters a new method brought along carry the method's own date. */
  for (const [key, v] of Object.entries(since.clientParameters)) {
    if (v === (since.clientMethods[key.slice(0, key.indexOf('-'))] ?? null)) since.clientParameters[key] = null;
  }
  for (const [key, v] of Object.entries(since.builderParameters)) {
    if (v === builderMethods[key.slice(0, key.indexOf('-'))]) since.builderParameters[key] = null;
  }
  const data = {
    schema: 1,
    source: `${REPO} ${FILE}, release tags ${first} to ${latest}`,
    first,
    latest,
    clientEvents: strip(since.clientEvents),
    clientMethods: strip(since.clientMethods),
    clientParameters: strip(since.clientParameters),
    builderStatics: strip(since.builderStatics),
    builderParameters: strip(since.builderParameters),
  };
  const text = `${JSON.stringify(data, null, 2)}\n`;
  if (process.argv.includes('--check')) {
    const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (now !== text) { console.error('data/abap2ui5-since.json is stale - node scripts/generate-abap2ui5-since.mjs'); process.exit(1); }
    console.error('data/abap2ui5-since.json is current');
    return;
  }
  fs.writeFileSync(OUT, text);
  fs.writeFileSync(MODULE, moduleText(data));
  console.error(`wrote ${path.relative(process.cwd(), OUT)} and ${path.relative(process.cwd(), MODULE)}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) await main();
