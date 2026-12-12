/*
 * abap2ui5-usage — which dated names of abap2UI5 a class uses, and so which
 * release it needs at least.
 *
 * data/abap2ui5-since.json dates the client API (cs_event constants, the
 * methods of z2ui5_if_client, a parameter a method gained later) and the view
 * builder (its statics, a parameter a method gained later). A consumer app
 * that called `z2ui5_cl_ui5_view_builder=>component_path( )` (1.151.0)
 * failed to activate on an older installation with `Method "COMPONENT_PATH"
 * is unknown`. `abap2ui5-api-too-new` reports that - but only where the
 * release is configured, which almost nobody does. The run summary therefore
 * says the other half without being asked: the highest release among the
 * names the sources use (`datedUses( )` per source, `minimumRelease( )` over
 * a run). Both read the SAME list, so the rule and the summary cannot
 * disagree about what a name needs.
 *
 * A reader module: it reaches no registry (rule 11). Read from the source
 * with comments blanked and literal content blanked, so a name quoted in a
 * string or a comment is no use of it. A name the data file does not date is
 * at or before its first release and not listed; a name on abap2UI5's main or
 * DEV branch is dated `main` / `DEV`, newer than every release.
 */
import { ABAP2UI5_SINCE } from './abap2ui5-since.mjs';
import { DEV_PREVIEW } from './abap2ui5-preview.mjs';
import { scrub, blankLiterals, parenRegion, namedArgMarks } from './abap.mjs';
import { dialectOf } from './builders.mjs';

/** Release order: `1.144.1` < `1.151.0` < `main` < `DEV` (DEV runs ahead of
 *  main). Negative when a is older. */
export function compareRelease(a, b) {
  const rank = (v) => (v === 'DEV' ? 2 : v === 'main' ? 1 : 0);
  if (rank(a) || rank(b)) return rank(a) - rank(b);
  const x = String(a).split('.').map(Number); const y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

/* `method-parameter` keys of one data map, grouped by method */
const byMethod = (map) => {
  const out = new Map();
  for (const [key, since] of Object.entries(map ?? {})) {
    const at = key.indexOf('-');
    const method = key.slice(0, at);
    if (!out.has(method)) out.set(method, []);
    out.get(method).push({ param: key.slice(at + 1), since, key });
  }
  return out;
};
const CLIENT_PARAMS = byMethod(ABAP2UI5_SINCE.clientParameters);
const BUILDER_PARAMS = byMethod(ABAP2UI5_SINCE.builderParameters);

/**
 * Every use of a dated name in one ABAP source, in source order:
 * `{ kind, name, since, offset, label }`. `kind` is `cs_event`, `method`
 * (of the client), `parameter` (`name` = `method-parameter`),
 * `builder-static` or `builder-parameter`; `label` is how a person writes it
 * (`component_path( )`, `cs_event-stop_timer`, `nav_app_leave( keep_messages = )`).
 * `code` may be handed in when the caller has it (the source with comments
 * and literal content blanked, offsets kept).
 */
export function datedUses(source, code = blankLiterals(scrub(source))) {
  const out = [];
  const add = (kind, name, since, offset, label) => { if (since) out.push({ kind, name, since, offset, label }); };

  for (const m of code.matchAll(/(?:z2ui5_if_client\s*=>|->)\s*cs_event-(\w+)/gi)) {
    const name = m[1].toUpperCase();
    // a DEV addition (lib/abap2ui5-preview.mjs) is in no release at all
    const since = ABAP2UI5_SINCE.clientEvents[name] ?? (DEV_PREVIEW.clientEvents.includes(name) ? 'DEV' : undefined);
    add('cs_event', name, since, m.index + m[0].length - m[1].length, `cs_event-${name.toLowerCase()}`);
  }

  /* a named argument the method gained after it came: read from the call's
   * own parentheses, top level only */
  const params = (map, method, open, kind) => {
    const dated = map.get(method);
    if (!dated) return;
    const { body } = parenRegion(code, open);
    for (const mark of namedArgMarks(body)) {
      const hit = dated.find((d) => d.param === mark.name);
      if (hit) add(kind, hit.key, hit.since, open + 1 + mark.nameStart, `${method}( ${hit.param} = )`);
    }
  };

  for (const m of code.matchAll(/\b\w*client\s*->\s*(\w+)\s*\(/gi)) {
    const name = m[1].toLowerCase();
    add('method', name, ABAP2UI5_SINCE.clientMethods[name], m.index + m[0].lastIndexOf(m[1]), `${name}( )`);
    params(CLIENT_PARAMS, name, m.index + m[0].length - 1, 'parameter');
  }

  /* The builder: its statics by class name, its parameters on the verbs of
   * a class that is written in its dialect - `->a( t = )` of some other
   * object is not the builder's `a( )` (rule 3: the vocabulary comes from
   * lib/builders.mjs). */
  const d = dialectOf(code);
  const classes = d.classes.join('|');
  for (const m of code.matchAll(new RegExp(`\\b(?:${classes})\\s*=>\\s*(\\w+)\\s*\\(`, 'gi'))) {
    const name = m[1].toLowerCase();
    const since = ABAP2UI5_SINCE.builderStatics?.[name] ?? (DEV_PREVIEW.builderStatics.includes(name) ? 'DEV' : undefined);
    add('builder-static', name, since, m.index + m[0].lastIndexOf(m[1]), `${name}( )`);
  }
  if (BUILDER_PARAMS.size && new RegExp(`(?:${d.factory}|${d.handleType})`, 'i').test(code)) {
    const verbs = [...BUILDER_PARAMS.keys()].join('|');
    for (const m of code.matchAll(new RegExp(`->\\s*(${verbs})\\s*\\(`, 'gi'))) {
      params(BUILDER_PARAMS, m[1].toLowerCase(), m.index + m[0].length - 1, 'builder-parameter');
    }
  }
  return out.sort((a, b) => a.offset - b.offset);
}

/**
 * The distinct names of a list of uses, newest first: `[{ name: label, since }]`
 * - what a result carries (`abap2ui5Uses`) and what the run summary merges.
 */
export function distinctUses(uses) {
  const seen = new Map();
  for (const u of uses) if (!seen.has(u.label)) seen.set(u.label, u.since);
  return [...seen].map(([name, since]) => ({ name, since }))
    .sort((a, b) => compareRelease(b.since, a.since) || a.name.localeCompare(b.name));
}

/**
 * The release a set of results needs at least: `{ minimum, uses }` with
 * `uses` the distinct names over all results, newest first, or null when no
 * source uses a dated name.
 */
export function minimumRelease(results) {
  const merged = new Map();
  for (const r of results) for (const u of r.abap2ui5Uses ?? []) if (!merged.has(u.name)) merged.set(u.name, u.since);
  if (!merged.size) return null;
  const uses = distinctUses([...merged].map(([label, since]) => ({ label, since })));
  return { minimum: uses[0].since, uses };
}
