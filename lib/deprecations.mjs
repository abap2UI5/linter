/*
 * deprecations — what abap2UI5 deprecated, removed or moved out, as data.
 *
 * The facts are the documentation's: resources/deprecations.md of
 * abap2UI5/docs, published as api/deprecations.json and vendored here
 * (data/deprecations.json, mirrored into lib/abap2ui5-deprecations.mjs by
 * scripts/sync-deprecations.mjs - docs/agents/data.md). Nothing about a
 * release, a successor or a repository is typed in this file or in a rule:
 * a rule asks here, and a sentence is built from the entry.
 *
 * One entry per name: { name, kind, of?, pattern?, status, replacement,
 * movedTo?, since, note? }. `kind` is what the name is - class, interface,
 * dictionary-object, method, parameter, constant, attribute, field - and
 * `of` the method a parameter or field belongs to. An entry with `pattern`
 * matches every name its `*` stands for; an exact entry outranks a pattern
 * and a longer pattern a shorter one (the file's own `matching` rule).
 */
import { ABAP2UI5_DEPRECATIONS } from './abap2ui5-deprecations.mjs';

export const DEPRECATIONS = ABAP2UI5_DEPRECATIONS.entries;

/** The kinds a global object name can have. */
export const OBJECT_KINDS = Object.freeze(['class', 'interface', 'dictionary-object']);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const exact = new Map();
const patterns = [];
for (const e of DEPRECATIONS) {
  if (e.pattern) patterns.push({ entry: e, re: new RegExp(`^${e.name.split('*').map(escape).join('\\w*')}$`) });
  else exact.set(`${e.kind} ${e.of ?? ''} ${e.name}`, e);
}
// the longest pattern first: `z2ui5_cl_util_api*` before `z2ui5_cl_util*`
patterns.sort((a, b) => b.entry.name.length - a.entry.name.length);

/** The entry for a name of one kind (and, for a parameter or a field, of one
 *  method), or null. Case-insensitive, like ABAP. */
export function deprecationOf(name, kind, of = '') {
  return exact.get(`${kind} ${String(of).toLowerCase()} ${String(name).toLowerCase()}`) ?? null;
}

/** The entry for a global object name - a class, an interface, a dictionary
 *  object - exact before pattern. `how` says which of the two matched. */
export function objectDeprecation(name) {
  const n = String(name).toLowerCase();
  for (const kind of OBJECT_KINDS) {
    const e = exact.get(`${kind}  ${n}`);
    if (e) return { entry: e, how: 'exact' };
  }
  const p = patterns.find((x) => OBJECT_KINDS.includes(x.entry.kind) && x.re.test(n));
  return p ? { entry: p.entry, how: 'pattern' } : null;
}

/** Every entry of one kind. */
export const deprecationsOfKind = (kind) => DEPRECATIONS.filter((e) => e.kind === kind);

/* release order of `1.140.0`-shaped strings: is `a` later than `b`? */
const later = (a, b) => {
  const x = String(a).split('.').map(Number); const y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};

/** The release a configured `abap2ui5` (config key, --abap2ui5) names, or
 *  null - unset, or nothing a release reads as. */
export const installedRelease = (abap2ui5) => (/^\d+(?:\.\d+){0,2}$/.test(String(abap2ui5 ?? '')) ? String(abap2ui5) : null);

/** Whether an entry has left abap2UI5 (removed, or moved out) on the
 *  configured release. A name that leaves in a LATER release is still there;
 *  unset, every entry is gone - abap2UI5 ships from main. */
export function goneOn(entry, abap2ui5) {
  if (!entry || (entry.status !== 'removed' && entry.status !== 'moved')) return false;
  const installed = installedRelease(abap2ui5);
  return !(installed && later(entry.since, installed));
}

/** The entry of a name REMOVED on the configured release, or null - for a
 *  rule that reports a name with a sentence and a fix of its own (the
 *  obsolete-* rules) and only takes from here whether, and since when, the
 *  name no longer exists. */
export function removalOn(abap2ui5, name, kind, of = '') {
  const e = deprecationOf(name, kind, of);
  return e?.status === 'removed' && goneOn(e, abap2ui5) ? e : null;
}

/** What such a rule says about a removed name: the release, and what it
 *  means for the class - the one wording of it, so the rules agree. */
export const removedClause = (since) => `was removed from abap2UI5 in ${since} — the class does not activate from that release on`;

/** "since 1.151.0" for a name the data dates, "" otherwise - for a rule whose
 *  sentence is its own and only lacks the release. */
export const sinceOfObject = (name) => objectDeprecation(name)?.entry.since ?? null;
