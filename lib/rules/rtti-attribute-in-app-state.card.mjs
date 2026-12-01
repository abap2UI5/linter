import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'rtti-attribute-in-app-state',
  summary: 'an app attribute that holds a type description (RTTI)',
  detail: 'abap2UI5 writes the app into the draft after every roundtrip. A type description — `REF TO cl_abap_structdescr`, `cl_abap_tabledescr`, `cl_abap_typedescr` and the rest of the family — is serialized without its object reference, and so is the `type` column of an `abap_component_tab`. Code that describes a table in one roundtrip and rebuilds it "from the components" in the next reads an initial reference: `cl_abap_structdescr=>create( )` raises `CX_SY_STRUCT_COMP_TYPE`. The first roundtrip works, the second does not, and a transpiled test suite that keeps its objects in memory never shows it. Reported: an instance attribute (`DATA`) of an app class typed as a reference to one of the `cl_abap_*descr` classes, or as `abap_component_tab` / `abap_componentdescr`. Not reported: `CLASS-DATA` (not part of the instance), a local variable, and a class that is not an app.',
  example: `CLASS zcl_app DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mt_comp TYPE abap_component_tab.   " its type references are gone after the draft
ENDCLASS.`,
  remedy: `CLASS zcl_app DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mr_tab TYPE REF TO data.   " the draft keeps it - describe it again per roundtrip
ENDCLASS.`,
});
