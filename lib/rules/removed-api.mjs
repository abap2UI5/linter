import { defineRule } from '../rule.mjs';
import { insideSegments, literalSegments, runtimeNameLiterals } from '../abap-helpers.mjs';
import { namedArgMarks, parenRegion } from '../abap.mjs';
import { apiVerdict } from '../released-api.mjs';
import { deprecationOf, deprecationsOfKind, objectDeprecation } from '../deprecations.mjs';

/*
 * A name abap2UI5 REMOVED, or MOVED to another repository - read from the
 * deprecations the documentation publishes as data (lib/deprecations.mjs),
 * so the release, the successor and the repository in the sentence are the
 * documentation's and none is typed here.
 *
 * The reader this is for writes abap2UI5 from memory - a developer coming
 * back after a year, a language model trained on 2024's examples. abaplint
 * answers `Method "set_nav_back" not found` and stops; this says since when,
 * and what to write.
 *
 * What it judges, each only where the source shows whose name it is (rule 5,
 * "unknown is not missing"):
 *
 *   an object        z2ui5_cl_pop_js_loader, z2ui5_cl_util_api…
 *   a client method  client->set_nav_back( … )
 *   a constant       client->cs_event-wizard_set_next_step
 *   an attribute     z2ui5_if_app~check_initialized
 *   a parameter      client->nav_app_leave( … ) with a parameter that went
 *   a field          client->_event( s_ctrl = VALUE #( check_allow_multi_req = … ) )
 *   a string         CREATE OBJECT o TYPE ('Z2UI5_CL_POP_JS_LOADER') - an object
 *                    named where the runtime resolves the name
 *   an implementation METHOD z2ui5_if_client~_event_client.
 *
 * What it leaves to the rule that already reports the very token - one
 * finding per token, and those rules carry a fix or a longer explanation:
 *
 *   non-released-api               every object its mirror knows (the moved
 *                                  src/99 objects, z2ui5_if_exit, …) - it
 *                                  takes the release from the same data
 *   obsolete-binder                _bind_edit( )
 *   obsolete-frontend-event        _event_client( )
 *   obsolete-model-update          the five *_model_update( ) methods
 *   obsolete-bind-argument         _bind( view = … )
 *   get-viewname-removed           get( )-viewname
 *
 * `deprecated` entries are not this rule's: such a name still compiles, and
 * the obsolete-* rules say so with a fix. A field with no method to read it
 * in (`cs_config-title`) is not judged - the source does not show whose
 * `cs_config` it is.
 *
 * A method that is gone is ONE finding: what the call passes is not judged
 * beside it (`window_bind_tab( t_sort = … )` - the parameter went in
 * 1.151.0, the method in 1.153.0, and the method's sentence is the one that
 * says what to write).
 *
 * The release the app runs on (`abap2ui5` in the config, --abap2ui5): a name
 * that left in a LATER release is still there on that system and is not
 * reported - the sentence says "does not compile on that release or a later
 * one", and the configured one is neither. Unset, every entry is judged:
 * abap2UI5 ships from main.
 */
const COVERED = Object.freeze({
  method: new Set(['_bind_edit', '_event_client', 'view_model_update', 'nest_view_model_update', 'nest2_view_model_update', 'popup_model_update', 'popover_model_update']),
  parameter: new Set(['_bind view']),
  field: new Set(['get viewname']),
});

/* release order of `1.140.0`-shaped strings */
const later = (a, b) => {
  const x = String(a).split('.').map(Number); const y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
};

function check({ model, src, report, ownObjects = null, abap2ui5 = null }) {
  const installed = /^\d+(?:\.\d+){0,2}$/.test(String(abap2ui5 ?? '')) ? String(abap2ui5) : null;
  const gone = (e) => Boolean(e) && (e.status === 'removed' || e.status === 'moved') && !(installed && later(e.since, installed));
  const inLiteral = insideSegments(literalSegments(src));
  const hit = (entry, name, offset, extra = {}) => report({
    value: name,
    member: entry.kind,
    status: entry.status,
    since: entry.since,
    replacement: entry.replacement,
    movedTo: entry.movedTo,
    of: entry.of,
    // a moved name compiles where its repository is installed; a removed one nowhere
    ...(entry.status === 'moved' ? { severity: 'warning' } : {}),
    dedupe: String(offset),
    offset,
    ...extra,
  });

  // ---- objects ------------------------------------------------------------
  const own = new Set([...src.matchAll(/\b(?:CLASS|INTERFACE)\s+(z2ui5_\w+)/gi)].map((m) => m[1].toLowerCase()));
  for (const name of ownObjects ?? []) own.add(String(name).toLowerCase());
  for (const m of src.matchAll(/\bz2ui5_\w+/gi)) {
    const name = m[0].toLowerCase();
    if (own.has(name) || inLiteral(m.index)) continue;
    if (apiVerdict(name)) continue; // non-released-api reports this token
    const found = objectDeprecation(name);
    if (!found || !gone(found.entry)) continue;
    /* A name only a MOVED pattern matches is one nobody listed: the objects
     * that moved are enumerated (released-api.mjs, checked upstream), so this
     * is somebody's own `z2ui5_cl_util…` class in a package this run does
     * not see. A removed pattern has no such second reading. */
    if (found.how === 'pattern' && found.entry.status === 'moved') continue;
    hit(found.entry, name, m.index);
  }

  /* ---- objects named in a string the runtime resolves ---------------------
   * `CREATE OBJECT o TYPE ('Z2UI5_CL_POP_JS_LOADER')`, `CALL METHOD (…)=>`,
   * `describe_by_name( … )`, a CONSTANTS value, a literal a dynamic position
   * reads through a variable (runtimeNameLiterals( )): it compiles, and fails
   * when the statement runs. Only those positions - a literal anywhere else
   * is a message or a comparison, and the name in it refers to nothing - and
   * only a literal that is the whole name. The same partition as above:
   * what non-released-api knows is its, an own object is nobody's. */
  for (const lit of model ? runtimeNameLiterals(model) : []) {
    if (own.has(lit.name) || apiVerdict(lit.name)) continue;
    const found = objectDeprecation(lit.name);
    if (!found || !gone(found.entry)) continue;
    if (found.how === 'pattern' && found.entry.status === 'moved') continue;
    hit(found.entry, lit.name, lit.offset, { literal: true, how: lit.how });
  }

  /* ---- an implementation of a method the interface no longer has ----------
   * `METHOD z2ui5_if_client~_event_client.` in a test double, or an ALIASES
   * for it: the class does not activate ("The method … is not declared or
   * inherited"). The data's methods are z2ui5_if_client's (what the calls
   * above read on `client->`), so only that interface is judged. Every
   * method counts here, the ones another rule reports as a CALL too: an
   * implementation is no call, and no other rule reads it. A class that
   * does not implement the interface cannot write the name this way, and
   * PARTIALLY IMPLEMENTED without the method is silent by construction. */
  for (const s of model ? model.statementsOf('METHOD', 'ALIASES') : []) {
    const t = s.tokens;
    for (let k = 1; k + 2 < t.length; k++) {
      if (t[k].kind !== 'word' || t[k].upper !== 'Z2UI5_IF_CLIENT' || t[k + 1].text !== '~' || t[k + 2].kind !== 'word') continue;
      const method = t[k + 2].text.toLowerCase();
      const e = deprecationOf(method, 'method');
      if (gone(e)) hit(e, `z2ui5_if_client~${method}`, t[k].start, { member: 'implementation', how: s.keyword.toLowerCase() });
    }
  }

  // ---- attributes of an interface: z2ui5_if_app~check_initialized -----------
  for (const e of deprecationsOfKind('attribute')) {
    if (!gone(e)) continue;
    for (const m of src.matchAll(new RegExp(`\\b${e.name.replace('~', '\\s*~\\s*')}\\b`, 'gi'))) {
      if (!inLiteral(m.index)) hit(e, e.name, m.index);
    }
  }

  // ---- constants: client->cs_event-name, z2ui5_if_client=>cs_event-name ------
  for (const m of src.matchAll(/(?:z2ui5_if_client\s*=>|->)\s*(cs_\w+-\w+)/gi)) {
    if (inLiteral(m.index)) continue;
    const e = deprecationOf(m[1], 'constant');
    if (gone(e)) hit(e, e.name, m.index + m[0].length - m[1].length);
  }

  // ---- client methods, and what a call passes --------------------------------
  for (const m of src.matchAll(/\b\w*client\s*->\s*(\w+)\s*\(/gi)) {
    if (inLiteral(m.index)) continue;
    const method = m[1].toLowerCase();
    const at = m.index + m[0].lastIndexOf(m[1]);
    const e = deprecationOf(method, 'method');
    if (gone(e)) {
      if (!COVERED.method.has(method)) hit(e, method, at);
      continue;
    }
    const params = deprecationsOfKind('parameter').filter((p) => p.of === method && gone(p) && !COVERED.parameter.has(`${method} ${p.name}`));
    const fields = deprecationsOfKind('field').filter((p) => p.of === method && gone(p) && !COVERED.field.has(`${method} ${p.name}`));
    if (!params.length && !fields.length) continue;
    const open = m.index + m[0].length - 1;
    const { body } = parenRegion(src, open);
    if (body === undefined) continue;
    const marks = namedArgMarks(body);
    for (const p of params) {
      const arg = marks.find((a) => a.name === p.name);
      if (arg) hit(p, p.name, open + 1 + arg.nameStart);
    }
    for (const f of fields) {
      // `s_ctrl-check_allow_multi_req`: the argument, and a component written in its value
      const [param, component] = f.name.split('-');
      if (!component || !marks.some((a) => a.name === param)) continue;
      const c = new RegExp(`\\b${component}\\s*=(?![>=])`, 'i').exec(body);
      if (c) hit(f, f.name, open + 1 + c.index);
    }
  }
}

const what = (f) => {
  switch (f.member) {
    case 'method': return `client->${f.value}( )`;
    case 'parameter': return `the parameter ${f.value} of ${f.of}( )`;
    case 'field': return `${f.value} of ${f.of}( )`;
    case 'implementation': return `${f.how === 'aliases' ? 'ALIASES … FOR' : 'METHOD'} ${f.value}`;
    default: return f.value;
  }
};

export default defineRule({
  id: 'removed-api',
  severity: 'error',
  category: 'lifecycle',
  scope: 'class',
  message: (f) => (f.member === 'implementation'
    ? `${what(f)} implements a method abap2UI5 removed from the interface in ${f.since} — on that release or a later one the class does not activate ("The method … is not declared or inherited"); delete the implementation`
    : f.literal
    ? `the ${f.how === 'constant' ? 'constant value' : 'string'} '${f.value}' names an object abap2UI5 ${f.status === 'moved' ? `moved to github.com/${f.movedTo}` : 'removed'} in ${f.since} — resolved at runtime (CREATE OBJECT … TYPE ( ), describe_by_name( )) it compiles, and fails when it runs${f.replacement ? `; instead: ${f.replacement}` : ''}`
    : f.status === 'moved'
    ? `${what(f)} was moved out of abap2UI5 in ${f.since}, to github.com/${f.movedTo} — it compiles only where that repository is installed next to abap2UI5${f.replacement ? `; its successor is ${f.replacement}` : ''}`
    : `${what(f)} was removed from abap2UI5 in ${f.since} — it does not compile on that release or a later one${f.replacement ? `; instead: ${f.replacement}` : ''}`),
  check,
});
