import { defineRule } from '../rule.mjs';
import { abapModel } from '../abap-model.mjs';
import { factsOf, inheritsApp } from '../guide-rules.mjs';

/* An instance attribute of an app class that holds RTTI: a reference to a
 * type description (`REF TO cl_abap_structdescr`) or a component table
 * (`abap_component_tab`, whose `type` column is such a reference). The app is
 * written into the draft after every roundtrip, and a type description is
 * serialized without its object reference - on the next roundtrip the
 * reference is initial, and `cl_abap_structdescr=>create( )` over the kept
 * components raises CX_SY_STRUCT_COMP_TYPE. A rebuild "from the components"
 * that works in the first roundtrip fails in the second (abap-check §5); the
 * transpiled suite keeps objects in memory and never shows it.
 *
 * nonserializable-attribute reads the classes the run holds; these are SAP's,
 * known by name. CLASS-DATA is not part of the instance and is not judged. */
const DESCR = /^ref\s+to\s+(cl_abap_(?:type|data|elem|struct|table|ref|class|intf|object|complex|enum)descr)$/i;
const COMPONENTS = /^(?:abap_component_tab|abap_componentdescr|cl_abap_structdescr=>component(?:_table)?|abap_component_view_tab)$/i;

function check({ source, classIndex, report }) {
  const model = abapModel(source);
  const facts = factsOf(model.src);
  if (!facts) return;
  if (!facts.app && inheritsApp(facts.superclass, classIndex) !== true) return;
  const definition = model.classes.find((c) => c.part === 'definition' && c.name === facts.name);
  if (!definition) return;
  for (const attr of definition.attributes) {
    if (attr.kind !== 'data') continue;
    const type = attr.type.trim();
    const descr = DESCR.exec(type)?.[1].toLowerCase();
    if (!descr && !COMPONENTS.test(type)) continue;
    report({ member: attr.name, value: descr ?? type.toLowerCase(), kind: descr ? 'descr' : 'components', offset: attr.start });
  }
}

export default defineRule({
  id: 'rtti-attribute-in-app-state',
  severity: 'warning',
  category: 'lifecycle',
  scope: 'app',
  message: (f) => `${f.member} keeps ${f.kind === 'descr' ? `a ${f.value} reference` : `${f.value}, whose type references are RTTI objects,`} in the app state — a type description does not survive the draft, so it is initial on the next roundtrip (CX_SY_STRUCT_COMP_TYPE on a rebuild from it); take the type from a data reference the draft keeps, or describe it again per roundtrip`,
  check,
});
