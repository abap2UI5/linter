import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'foreign-source',
  summary: "Remove Markdown fences or generated JavaScript from the class",
  detail: "An answer copied from a fenced block can contain the delimiters or the JavaScript representation of an inherited constructor. Keep only the ABAP body.",
  example: "function Object() { [native code] }",
  remedy: "CLASS zcl_app DEFINITION PUBLIC. ENDCLASS.",
});
