import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'expression-compares-boolean-to-string',
  summary: "an expression binding compares an `abap_bool` or a numeric attribute with a string literal - `${/MV_FLAG} === 'X'`",
  detail: "In ABAP the flag is `'X'`. In the model it is `true`: abap2UI5 writes an `abap_bool` (also `abap_boolean`, `xsdboolean`, `flag`, `xfeld`) as a JSON boolean and a numeric attribute (`i`, `int8`, `p`, `f`, `decfloat*`) as a number. So `{= ${/MV_LOCKED} === 'X' }` - and `== 'X'`, `!== ''` - has the same result for every value, and `{= ${/MV_COUNT} === '0' }` is false for every count. The view loads; the control is never shown, enabled or styled, and nothing says why. Judged where the linter knows the ABAP type behind the path: an attribute of the class, or a field of the row a template is bound against. A number under `==` / `!=` is not reported (`0 == '0'` is true in JavaScript), nor is a `string`, `c`, `n`, `d` or `t` attribute, a `char1` flag that is not typed `abap_bool`, a type this source does not show, a named model or a path with a formatter.",
  example: "DATA mv_locked TYPE abap_bool.\n…\n)->a( n = `visible` v = |\\{= ${ client->_bind( mv_locked ) } === 'X' \\}| )",
  remedy: "DATA mv_locked TYPE abap_bool.\n…\n)->a( n = `visible` v = |\\{= ${ client->_bind( mv_locked ) } === true \\}| )",
});
