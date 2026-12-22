import { defineRule } from '../rule.mjs';
import { builderCalls } from '../builder-calls.mjs';
import { parenRegion, parseNamedArgs } from '../abap.mjs';

function check({ code, src, d, report }) {
  if (!d) return;
  for (const call of builderCalls(code)) {
    if (call.static || ![d.open, d.leaf, d.att].includes(call.name.toLowerCase())) continue;
    const { body } = parenRegion(src, code.indexOf('(', call.offset));
    if (body === undefined) continue;
    const args = parseNamedArgs(body);
    if (!body.trim() || (/^\s*\w+\s*=/.test(body) && !Object.hasOwn(args, 'n'))) {
      report({ offset: call.offset, dedupe: String(call.offset) });
    }
  }
}

export default defineRule({
  id: 'missing-builder-argument',
  severity: 'error',
  category: 'structure',
  scope: 'app',
  optIn: true,
  message: () => "Supply the mandatory name parameter n on this builder call",
  check,
});
