import { defineRule } from '../rule.mjs';

function check({ source, model, report }) {
  // A fence is three backticks, which would otherwise open an ABAP literal.
  let fenced = false;
  for (const m of source.matchAll(/^[ \t]*(?:```(?:abap)?|function\s+Object\(\)\s*\{\s*\[native code\]\s*\}\.?)[ \t]*\r?$/gim)) {
    if (!fenced && !model.code.slice(m.index, m.index + m[0].length).trim()) continue;
    if (m[0].includes('```')) fenced = !fenced;
    report({ offset: m.index, dedupe: String(m.index) });
  }
}

export default defineRule({
  id: 'foreign-source',
  severity: 'error',
  category: 'structure',
  scope: 'class',
  optIn: true,
  message: () => "Remove Markdown fences or generated JavaScript from the class",
  check,
});
