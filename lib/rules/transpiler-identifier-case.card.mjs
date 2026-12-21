import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'transpiler-identifier-case',
  summary: "Prefer lowercase local builder handles for the JavaScript transpiler",
  detail: "Mixed-case inline builder handles can produce unresolved JavaScript references in local browser tests. ABAP itself accepts them. Preserve the case of UI5 names.",
  example: "DATA(rowCode) = root->ele( `HBox` ).",
  remedy: "DATA(row_code) = root->ele( `HBox` ).",
});
