import { defineRule } from '../rule.mjs';

function check({ model, source, report }) {
  for (const statement of model.statements) {
    if (statement.keyword !== 'DATA') continue;
    const offset = statement.start;
    const match = /^DATA\(\s*(\w+)\s*\)(?=\s+TYPE\b)/i.exec(model.code.slice(offset, statement.end));
    if (!match) continue;
    // Preserve the name, its type and source case. Comments inside the
    // declaration belong to the author and must never disappear.
    const end = offset + match[0].length;
    const original = source.slice(offset, end);
    const fixes = original === match[0]
      ? [{ start: offset, end, text: original.slice(0, 4) + ' ' + match[1] }]
      : undefined;
    report({ offset, dedupe: String(offset), ...(fixes && { fixes }) });
  }
}

export default defineRule({
  id: 'invalid-inline-declaration',
  severity: 'error',
  category: 'structure',
  scope: 'class',
  optIn: true,
  fixable: true,
  message: () => 'Use DATA name TYPE type or infer the type with DATA(name) = expression',
  check,
});
