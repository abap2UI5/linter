import { defineRule } from '../rule.mjs';

function check({ model: { code }, report }) {
  let first = true;
  for (const m of code.matchAll(/\bCLASS\s+[\w/]+\s+DEFINITION\s+PUBLIC\b/gi)) {
    if (!first) report({ offset: m.index, dedupe: String(m.index) });
    first = false;
  }
}

export default defineRule({
  id: 'multiple-global-classes',
  severity: 'error',
  category: 'structure',
  scope: 'class',
  optIn: true,
  message: () => "Move the second public class to its own .clas.abap file",
  check,
});
