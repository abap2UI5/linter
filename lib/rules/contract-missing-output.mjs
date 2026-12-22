import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'contract-missing-output',
  severity: 'error',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Expose the required output binding" + ' (' + f.member + ')',
  check({ outputs, bindings, report }) {
    for (const member of outputs) if (!bindings.has(member.toUpperCase())) report({ member });
  },
});
