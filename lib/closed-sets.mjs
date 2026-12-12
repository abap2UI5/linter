/*
 * closed-sets — the closed sets of abap2UI5 ONE RUN judges against.
 *
 * The mirrors in lib/ (frontend-actions.mjs, formatters.mjs, released-api.mjs,
 * cc-controls.mjs) are module constants, in step with the vendored
 * data/abap2ui5-manifest.json. That makes a name the framework adds unknown
 * until a linter release follows - and the framework's own CI, which lints
 * its samples with this linter, went red twice on exactly that (a frontend
 * action, a companion control event) before the linter knew the name.
 *
 * So a run may be handed another manifest of abap2UI5's format
 * (`abap2ui5Manifest`: the parsed object for the library and `./check`; a
 * file for the CLI and the config, read there). Its sets then REPLACE the
 * bundled ones for that run: the manifest says what the release the app runs
 * on has, and a name a newer framework dropped is as unknown as a name it
 * never had. What a removed name is CALLED in a finding - the release, the
 * successor - stays with lib/deprecations.mjs (the documentation's data);
 * the manifest decides membership only. The two do not meet on one token:
 * removed-api judges a `cs_event-<name>` constant, unknown-frontend-action a
 * literal action name.
 *
 * Everything a rule or a reader takes from a mirror is passed in as `sets`
 * (check.mjs resolves them once per call, closedSetsOf( )); absent, a reader
 * falls back to BUNDLED_SETS, so a caller of a single reader keeps working.
 *
 * What a manifest cannot say stays the bundled mirror's: the release a
 * CONTROL_GLOBAL method needs (GLOBAL_TARGET_SINCE), the type of a companion
 * control property (a name only the manifest knows is `any`, an event it
 * alone knows has no declared parameters), the replacement an obsolete
 * companion control names, the DEV preview (lib/abap2ui5-preview.mjs - a
 * manifest is the release it describes, so nothing is added to it).
 *
 * No file system and no rule: lib/check.mjs reaches this.
 */
import { validateManifest } from './abap2ui5-manifest.mjs';
import {
  FRONTEND_EVENTS, FRONTEND_EVENT_ALIASES, SERVER_EVENTS, GLOBAL_TARGETS, CSS_PROPERTIES,
  CONTROL_METHOD_DENY_EXACT, CONTROL_METHOD_DENY_PREFIXES, BINDING_METHODS, FILTER_OPERATORS,
  URLHELPER_ACTIONS, URL_POLICIES, CONTROL_METHOD_KINDS, CONTROL_METHOD_ID_ARG, MESSAGE_BOX_TYPES,
  SHORTCUT_MODIFIERS, SHORTCUT_ALIASES, VIEW_SLOTS, controlMethodIdArgs,
} from './frontend-actions.mjs';
import { CURATED_FORMATTERS } from './formatters.mjs';
import { CC_CONTROLS, CC_METADATA, ccMetadataOf } from './cc-controls.mjs';
import { RELEASED_OBJECTS } from './released-api.mjs';

/** The sets every run judges against unless it is handed a manifest: the
 *  mirrors as they are. `manifest` is null - the bundled data. */
export const BUNDLED_SETS = Object.freeze({
  manifest: null,
  frontendEvents: FRONTEND_EVENTS,
  frontendEventAliases: FRONTEND_EVENT_ALIASES,
  serverEvents: SERVER_EVENTS,
  globalTargets: GLOBAL_TARGETS,
  cssProperties: CSS_PROPERTIES,
  controlMethodDenyExact: CONTROL_METHOD_DENY_EXACT,
  controlMethodDenyPrefixes: CONTROL_METHOD_DENY_PREFIXES,
  bindingMethods: BINDING_METHODS,
  filterOperators: FILTER_OPERATORS,
  urlHelperActions: URLHELPER_ACTIONS,
  urlPolicies: URL_POLICIES,
  controlMethodKinds: CONTROL_METHOD_KINDS,
  controlMethodIdArg: CONTROL_METHOD_ID_ARG,
  messageBoxTypes: MESSAGE_BOX_TYPES,
  shortcutModifiers: SHORTCUT_MODIFIERS,
  shortcutAliases: SHORTCUT_ALIASES,
  viewSlots: VIEW_SLOTS,
  formatters: CURATED_FORMATTERS,
  releasedObjects: RELEASED_OBJECTS,
  ccControls: CC_CONTROLS,
  ccMetadata: CC_METADATA,
});

/* `order` first, in its order, then what only `names` has: a list whose order
 * a message prints (the view slots) keeps the mirror's where the two agree. */
const inOrder = (order, names) => [...order.filter((n) => names.includes(n)), ...names.filter((n) => !order.includes(n))];

/* The companion controls of a manifest as mirrors (the shape of CC_CONTROLS):
 * a property or event the bundled mirror has keeps its declaration, a name
 * only the manifest has is declared untyped. A control the bundled mirror
 * records as removed upstream (`obsolete.removedAfter`) is kept although the
 * manifest has none - the installations on that release still do, and
 * obsolete-custom-control is what says to move off it. */
function ccControlsOf(manifestControls) {
  const out = {};
  for (const [name, m] of Object.entries(manifestControls)) {
    const mirror = CC_CONTROLS[name];
    const base = m.base && m.base !== 'sap/ui/core/Control' ? m.base : undefined;
    const entry = {};
    if (base) entry.base = base;
    // a renderer module belongs to the base it renders
    if (mirror?.renderer && (mirror.base || undefined) === base) entry.renderer = mirror.renderer;
    entry.properties = Object.fromEntries(m.properties.map((p) => [p, mirror?.properties[p] ?? { type: 'any' }]));
    entry.events = Object.fromEntries(m.events.map((e) => [e, mirror?.events[e] ?? { parameters: {} }]));
    if (mirror?.obsolete) entry.obsolete = mirror.obsolete;
    out[name] = entry;
  }
  for (const [name, mirror] of Object.entries(CC_CONTROLS)) {
    if (!out[name] && mirror.obsolete?.removedAfter) out[name] = mirror;
  }
  return out;
}

/** A run's sets from a manifest of abap2UI5's format (validated - a manifest
 *  of another schema or missing a set throws, saying which). */
function setsFromManifest(m) {
  try {
    validateManifest(m);
  } catch (e) {
    throw new Error(`abap2ui5Manifest: ${e.message}`);
  }
  const frontendEvents = [...m.frontendEvents];
  /* The cs_event values that are not dispatch-table names are consumed or
   * remapped by the server - accepted all the same, as check-upstream holds
   * the mirrors to: every cs_event value is accepted somewhere. */
  const serverSide = m.clientEvents.filter((n) => !frontendEvents.includes(n));
  const frontendEventAliases = FRONTEND_EVENT_ALIASES.filter((n) => serverSide.includes(n));
  const serverEvents = inOrder(SERVER_EVENTS, serverSide.filter((n) => !frontendEventAliases.includes(n)));
  const controlMethodKinds = Object.fromEntries(Object.entries(m.controlMethodKinds).map(([k, v]) => [k, [...v]]));
  const ccControls = ccControlsOf(m.companionControls);
  return Object.freeze({
    manifest: m,
    frontendEvents,
    frontendEventAliases,
    serverEvents,
    globalTargets: Object.fromEntries(Object.entries(m.globalTargets).map(([k, v]) => [k, [...v]])),
    cssProperties: [...m.cssProperties],
    controlMethodDenyExact: [...m.controlMethodDenyExact],
    controlMethodDenyPrefixes: [...m.controlMethodDenyPrefixes],
    bindingMethods: [...m.bindingMethods],
    filterOperators: [...m.filterOperators],
    urlHelperActions: [...m.urlHelperActions],
    urlPolicies: [...m.urlPolicies],
    controlMethodKinds,
    controlMethodIdArg: controlMethodIdArgs(controlMethodKinds),
    messageBoxTypes: [...m.messageBoxTypes],
    shortcutModifiers: [...m.shortcutModifiers],
    shortcutAliases: { ...m.shortcutAliases },
    viewSlots: inOrder(VIEW_SLOTS, m.viewSlots),
    formatters: [...m.formatters],
    releasedObjects: m.objects['src/02'].map((n) => n.toLowerCase()),
    ccControls,
    ccMetadata: ccMetadataOf(ccControls),
  });
}

/* Per manifest OBJECT: a run hands the same one to every file (and a worker
 * thread gets its copy once), so the sets are derived once per run. */
const derived = new WeakMap();

/** The closed sets for a run: BUNDLED_SETS without a manifest, the
 *  manifest's otherwise. Throws for a manifest that is not one. */
export function closedSetsOf(manifest) {
  if (manifest == null) return BUNDLED_SETS;
  if (typeof manifest !== 'object' || Array.isArray(manifest)) {
    throw new Error('abap2ui5Manifest: expected the parsed manifest (an object) - the CLI and the config take a file, the library the JSON it holds');
  }
  let sets = derived.get(manifest);
  if (!sets) {
    sets = setsFromManifest(manifest);
    derived.set(manifest, sets);
  }
  return sets;
}
