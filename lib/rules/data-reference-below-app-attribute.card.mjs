import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'data-reference-below-app-attribute',
  summary: 'a `REF TO data` in a line or a structure of an app attribute, or in an object the app keeps',
  detail: 'abap2UI5 writes the app into the draft after every roundtrip. Before it does, it takes the `REF TO data` that are **PUBLIC attributes of the app** out and stores them as S-RTTI, because `CALL TRANSFORMATION` refuses a reference to data whose type has no name. It does not look further: a `REF TO data` component of the structure or table line an instance attribute is typed with (any visibility, any depth), or a `REF TO data` instance attribute of another serializable class the app keeps an object of, goes into the asXML as it is. Once it points to data of a type without a name - a select-option, `DATA … TYPE STANDARD TABLE OF …`, a copy made with `CREATE DATA … LIKE` - the first roundtrip ends in `APP_SERIALIZATION_ERROR` / `CX_REFERENCE_NOT_SERIALIZABLE`; from @abap2ui5/node-runtime 1.152.0 on the transpiled runtime refuses it as well. A warning: whether the target has a named type is decided at run time. Read are the TYPES of the class, its inline `DATA: BEGIN OF` structures and the types of other classes of the run; a DDIC type or a class outside the paths is not judged, nor is a typed reference (`REF TO ty_s_row`) or `CLASS-DATA`.',
  example: `TYPES: BEGIN OF ty_s_kept,
         name  TYPE string,
         value TYPE REF TO data,
       END OF ty_s_kept.
DATA mt_kept TYPE STANDARD TABLE OF ty_s_kept WITH EMPTY KEY.`,
  remedy: `TYPES: BEGIN OF ty_s_kept,
         name  TYPE string,
         value TYPE string,   " the data as asXML or S-RTTI text
       END OF ty_s_kept.
DATA mt_kept TYPE STANDARD TABLE OF ty_s_kept WITH EMPTY KEY.`,
});
