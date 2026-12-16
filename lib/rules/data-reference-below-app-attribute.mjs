import { defineRule } from '../rule.mjs';
import { abapModel } from '../abap-model.mjs';
import { declaredTypesOf } from '../reconstruct-model.mjs';
import { factsOf, heldDataRefs, inheritsApp, serializableOf } from '../guide-rules.mjs';

/* A `REF TO data` the framework does not dissolve. abap2UI5 writes the app
 * into the draft after every roundtrip, and before it does it takes the data
 * references out and stores them as S-RTTI (z2ui5_cl_ui5_srv_model_db,
 * main_attri_db_save_srtti), because CALL TRANSFORMATION refuses a reference
 * to data whose type has no name ("The (Anonymous) data object referenced
 * has only got a technical type"). It finds them by its dissolve walk
 * (z2ui5_cl_ui5_srv_model, dissolve_run): the PUBLIC attributes of the app,
 * the components of a structure among them (diss_struc) and the PUBLIC
 * attributes of an object one of them holds (diss_oref) - and nothing else.
 * Not walked, so written as it is:
 *
 *   1. a `REF TO data` in the LINE of a table, at any depth below an
 *      instance attribute of the app (a table is a leaf to the walk);
 *   2. a `REF TO data` component, at any depth, below an instance attribute
 *      of the app that is not PUBLIC (the walk starts at the public ones);
 *   3. a `REF TO data` instance attribute of a class the app keeps an object
 *      of (`DATA mo_grid TYPE REF TO zcl_grid`, superclasses included) that
 *      is not PUBLIC, or any of them when the app's attribute is not PUBLIC.
 *      One step; a class of the run that is serializable (one that is not
 *      is not written at all: nonserializable-attribute's) and no app.
 *
 * Read are the TYPES of the class, its inline `DATA: BEGIN OF` structures and
 * the types of other classes of the run (`zcl_x=>ty_t_rows`, the class
 * index). APP_SERIALIZATION_ERROR, CX_REFERENCE_NOT_SERIALIZABLE on the
 * first roundtrip - once the reference points to data of a type without a
 * name, which no static check sees; a warning therefore
 * (abap2UI5-addons/abap-cloud-gui#108). Not judged: the attribute that IS a
 * REF TO data (nonpublic-data-reference's, or dissolved), CLASS-DATA, a typed
 * reference (`REF TO ty_s_row`), and a type this run does not show (a DDIC
 * type, a class outside the paths) - unknown is not missing. */
const REF_DATA = /^ref\s+to\s+data$/i;
const REF_TO = /^ref\s+to\s+([\w/]+)$/i;
/* `[standard|sorted|hashed] table of <row>[ with …| initial size …]` */
const TABLE_OF = /^(?:(?:standard|sorted|hashed|index|any)\s+)?table\s+of\s+(.+?)(?:\s+(?:with|initial)\b.*)?$/i;
const MAX_DEPTH = 15;

/* The paths below `type` that end in a REF TO data, each as `{ path, line }`:
 * the components joined by `-` (a table line adds none), and whether a table
 * line lies on the way. `scope` is the owner's declared types
 * (declaredTypesOf( )). */
function refsBelow(type, scope, classIndex, path, depth, line, out, seen) {
  const t = String(type ?? '').trim().toLowerCase();
  if (!t || depth > MAX_DEPTH) return;
  if (REF_DATA.test(t)) { if (depth > 0) out.push({ path: path.join('-'), line }); return; }
  const table = TABLE_OF.exec(t);
  if (table) { refsBelow(table[1], scope, classIndex, path, depth + 1, true, out, seen); return; }
  let types = scope;
  let name = t;
  const q = /^([\w/]+)=>(\w+)$/.exec(t);
  if (q) {
    types = classIndex?.get(q[1])?.types ?? null;
    name = q[2];
  }
  if (!types || !/^[\w/]+$/.test(name)) return;
  const key = `${q ? q[1] : ''}=>${name}`;
  if (seen.has(key)) return;
  seen.add(key);
  if (types.structs.has(name)) {
    for (const f of types.structs.get(name)) {
      if (f.name) refsBelow(f.type, types, classIndex, [...path, f.name], depth + 1, line, out, seen);
    }
  } else if (types.tables.has(name)) {
    refsBelow(types.tables.get(name), types, classIndex, path, depth + 1, true, out, seen);
  }
  seen.delete(key);
}

function check({ source, classIndex, report }) {
  const model = abapModel(source);
  const facts = factsOf(model.src);
  if (!facts) return;
  if (!facts.app && inheritsApp(facts.superclass, classIndex) !== true) return;
  const definition = model.classes.find((c) => c.part === 'definition' && c.name === facts.name);
  if (!definition) return;
  let own;
  for (const attr of definition.attributes) {
    if (attr.kind !== 'data') continue;
    const type = attr.type.trim();
    if (REF_DATA.test(type)) continue;
    const open = attr.visibility === 'public';
    const held = REF_TO.exec(type)?.[1].toLowerCase();
    if (held) {
      const refs = heldDataRefs(held, classIndex);
      if (!refs?.length || serializableOf(held, classIndex) !== true) continue;
      const hf = classIndex.get(held);
      if (hf.app || inheritsApp(hf.superclass, classIndex) === true) continue;
      for (const r of refs) {
        if (open && r.visibility === 'public') continue;
        report({ member: attr.name, value: r.path, kind: 'object', hidden: open ? null : attr.visibility, refVisibility: r.visibility, offset: attr.start });
      }
      continue;
    }
    own ??= declaredTypesOf(model.src, { untyped: true }) ?? { structs: new Map(), tables: new Map() };
    const out = [];
    refsBelow(attr.structure ? attr.name : type, own, classIndex, [], 0, false, out, new Set());
    const paths = new Map();
    for (const r of out) if (r.line || !open) paths.set(r.path, r.line);
    for (const [p, line] of paths) {
      report({ member: attr.name, value: p, kind: line ? 'line' : 'component', hidden: open ? null : attr.visibility, offset: attr.start });
    }
  }
}

export default defineRule({
  id: 'data-reference-below-app-attribute',
  severity: 'warning',
  category: 'lifecycle',
  scope: 'app',
  message: (f) => (f.kind === 'object'
    ? (f.hidden ? `${f.member} is ${String(f.hidden).toUpperCase()} and keeps an object with the REF TO data ${f.value}` : `${f.member} keeps an object whose ${f.value} is a ${String(f.refVisibility).toUpperCase()} REF TO data`)
    : `${f.member} holds a REF TO data ${f.kind === 'line' ? 'in a table line' : `below a ${String(f.hidden).toUpperCase()} attribute`} (${f.member}-${f.value})`)
    + ' - abap2UI5 dissolves REF TO data only along PUBLIC attributes and structure components, so this one goes into the draft as it is, refused (APP_SERIALIZATION_ERROR) once it points to data of a type without a name. Keep it as asXML or S-RTTI text',
  check,
});
