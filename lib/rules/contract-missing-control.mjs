import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'contract-missing-control',
  severity: 'error',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Add the required local ID" + ' (' + f.member + ')',
  check({ controls, report }) {
    for (const { id, matches } of controls) if (!matches.length) report({ member: id });
  },
});
