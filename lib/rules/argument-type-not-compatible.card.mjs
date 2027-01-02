import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'argument-type-not-compatible',
  summary: 'A number, date, NUMC or text symbol passed where the view builder or `client` takes a `string` / `clike`',
  detail: 'The view builder types its parameters `string`, and `client` types most of its own `clike`. Both are passed by reference, and a by-reference parameter takes a *compatible* data object — there is no conversion as in an assignment. So `a( n = `text` v = mv_count )` with an integer, a `c LENGTH 10`, a date or a text symbol (`\'Save\'(001)`) is *"The type "I" of "MV_COUNT" is not compatible with the type "STRING" of "V""*, and the class does not activate. Nothing outside a system objects unless abaplint runs with `check_syntax`: the transpiled runtime does not check it. `clike` takes every character-like field and refuses numbers only — `message_toast_display( text = mv_count )`, `duration = 3000`. Judged for a single data object whose type this class declares: an attribute, a local, a parameter, a component of a structure or of a loop row, a system field, a number, a text symbol. A name typed elsewhere is not judged, nor is a call or a calculation. A flag in `v` is `unconverted-abap-boolean`.',
  example: `DATA count TYPE i.
DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
view->tag( \`Text\`
    )->a( n = \`text\`  v = count ).`,
  remedy: `DATA count TYPE i.
DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
view->tag( \`Text\`
    )->a( n = \`text\`  v = |{ count }| ).`,
  fixNote: 'The value is written into a string template, `|{ count }|`, which has the type `string` and shows the number, the code or the date as it is stored. The line did not activate before, so no behaviour changes. A parameter typed `i` or `abap_bool` is reported without a correction.',
});
