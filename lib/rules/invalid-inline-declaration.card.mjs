import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'invalid-inline-declaration',
  fixNote: 'Remove the parentheses around a single name preceding an explicit TYPE declaration. Keep the type and the name.',
  summary: "Use DATA name TYPE type or infer the type with DATA(name) = expression",
  detail: "An inline declaration cannot also specify TYPE. Keep the explicit type when no right-hand expression is available.",
  example: "DATA(names) TYPE string_table.",
  remedy: "DATA names TYPE string_table.",
});
