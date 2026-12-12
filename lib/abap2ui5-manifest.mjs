/*
 * abap2ui5-manifest — the shape of the manifest abap2UI5 writes of its own
 * closed sets, and the one reader that validates it.
 *
 * abap2UI5 generates `.github/shared/linter-manifest.json` from its sources
 * (its `.github/scripts/generate-linter-manifest.mjs`, gated there by
 * `check:linter-manifest`). Three readers take it here:
 *
 *   scripts/check-upstream.mjs   compares the mirrors in lib/ with one
 *   scripts/sync-manifest.mjs    vendors one as data/abap2ui5-manifest.json
 *   lib/closed-sets.mjs          a run's closed sets, from the manifest the
 *                                run was handed (`abap2ui5Manifest`)
 *
 * A LEAF: no file system, no mirror, no rule - lib/check.mjs reaches it, and
 * a browser bundle imports that. Reading the file is the CLI's job
 * (`--abap2ui5-manifest`, the config's `abap2ui5Manifest`); a library caller
 * hands the parsed object over.
 *
 * A file of another shape is refused with what is wrong, never read in part:
 * a manifest missing a set would make every name of that set unknown, which
 * is a run full of false findings that look like the framework's fault.
 */

/* The version of the manifest shape. Raised when a key changes its meaning or
 * goes away - a new key is not a new version. */
export const MANIFEST_SCHEMA = 1;

/* The keys a manifest must carry, with the JSON type of each - the sets
 * abap2UI5 writes down:
 *
 *   formatters, clipboardCallbacks   app/webapp/model/{formatter,clipboard}.js
 *   messageBoxTypes                  ct_box_type of z2ui5_cl_ui5_srv_message
 *   clientEvents                     z2ui5_if_client=>cs_event
 *   companionControls                app/webapp/cc/*.js: name -> { properties,
 *                                    events, base, obsolete }
 *   frozenBuilderHelpers             z2ui5_cl_xml_view_cc: helper -> control
 *                                    (null since 1.151.0: the class left
 *                                    abap2UI5 for abap2UI5-ext)
 *   objects                          package -> the abapGit objects in it
 *   globalTargets, cssProperties, controlMethodDenyExact,
 *   controlMethodDenyPrefixes, bindingMethods, frontendEvents,
 *   filterOperators, viewSlots, shortcutModifiers, shortcutAliases,
 *   urlHelperActions, controlMethodKinds, urlPolicies
 *                                    app/webapp/core/actions/*.js
 */
export const MANIFEST_KEYS = Object.freeze({
  formatters: 'array', clipboardCallbacks: 'array', messageBoxTypes: 'array', clientEvents: 'array',
  companionControls: 'object', objects: 'object', globalTargets: 'object', cssProperties: 'array',
  controlMethodDenyExact: 'array', controlMethodDenyPrefixes: 'array', bindingMethods: 'array',
  frontendEvents: 'array', filterOperators: 'array', viewSlots: 'array', shortcutModifiers: 'array',
  shortcutAliases: 'object', urlHelperActions: 'array', controlMethodKinds: 'object', urlPolicies: 'array',
});

const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNames = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const MODULE_PATH = /^[A-Za-z_$][\w$]*(?:\/[A-Za-z_$][\w$]*)*$/;

/** Validate a parsed manifest and return it: the schema, every key of
 *  MANIFEST_KEYS with its type, and the inner shape of what a run reads (a
 *  list of names is a list of strings; a companion control has its lists).
 *  Throws with what is wrong - the caller says which file. Never writes to
 *  it: a library caller may hand over a frozen object. */
export function validateManifest(m) {
  if (!isObject(m)) throw new Error('expected a JSON object');
  if (m.schema !== MANIFEST_SCHEMA) throw new Error(`schema ${JSON.stringify(m.schema)} - this linter reads schema ${MANIFEST_SCHEMA}`);
  for (const [key, type] of Object.entries(MANIFEST_KEYS)) {
    const v = m[key];
    const ok = type === 'array' ? Array.isArray(v) : isObject(v);
    if (!ok) throw new Error(`'${key}' must be ${type === 'array' ? 'an array' : 'an object'}`);
    if (type === 'array' && !isNames(v)) throw new Error(`'${key}' must be an array of names (strings)`);
  }
  for (const key of ['globalTargets', 'controlMethodKinds']) {
    const bad = Object.keys(m[key]).find((k) => !isNames(m[key][k]));
    if (bad !== undefined) throw new Error(`'${key}.${bad}' must be an array of strings`);
  }
  const alias = Object.keys(m.shortcutAliases).find((k) => typeof m.shortcutAliases[k] !== 'string');
  if (alias !== undefined) throw new Error(`'shortcutAliases.${alias}' must be a string`);
  if (!isNames(m.objects['src/02'])) throw new Error("'objects' must carry 'src/02', the released package, as an array of names");
  /* A companion control's names go into the render harness as a script
   * (ccMirrorScript( ) in lib/cc-controls.mjs), so they are held to what
   * abap2UI5's own can be: identifiers, and a base that is a module path. */
  for (const [name, cc] of Object.entries(m.companionControls)) {
    if (!isObject(cc) || !isNames(cc.properties) || !isNames(cc.events)) {
      throw new Error(`'companionControls.${name}' must be { properties: [...], events: [...], base, obsolete }`);
    }
    const odd = [name, ...cc.properties, ...cc.events].find((n) => !IDENTIFIER.test(n));
    if (odd !== undefined) throw new Error(`'companionControls.${name}' names ${JSON.stringify(odd)}, which is no identifier`);
    if (cc.base != null && (typeof cc.base !== 'string' || !MODULE_PATH.test(cc.base))) {
      throw new Error(`'companionControls.${name}.base' must be a module path like "sap/m/Input"`);
    }
  }
  if (m.frozenBuilderHelpers === undefined) m.frozenBuilderHelpers = null;
  if (m.builderStatics === undefined) m.builderStatics = null;
  return m;
}

/** Parse and validate a manifest (text). Throws with what is wrong. */
export function parseManifest(text) {
  let m;
  try { m = JSON.parse(String(text).replace(/^﻿/, '')); } catch (e) { throw new Error(`not JSON - ${e.message}`); }
  return validateManifest(m);
}
