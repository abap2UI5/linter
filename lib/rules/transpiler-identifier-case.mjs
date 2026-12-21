import { defineRule } from '../rule.mjs';
import { builderCalls } from '../builder-calls.mjs';

function check({ code, report }) {
  for (const { capture, offset } of builderCalls(code)) {
    if (capture && /[a-z]/.test(capture) && /[A-Z]/.test(capture)) report({ member: capture, offset });
  }
}

export default defineRule({
  id: 'transpiler-identifier-case',
  severity: 'hint',
  category: 'structure',
  scope: 'app',
  optIn: true,
  message: () => "Prefer lowercase local builder handles for the JavaScript transpiler",
  check,
});
