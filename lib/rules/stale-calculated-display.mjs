import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'stale-calculated-display',
  severity: 'hint',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Bind the formatted result or rebuild the view" + ' (' + f.member + ')',
  check({ templates, writes, report }) {
    for (const { member, offset } of templates) if (writes.has(member)) report({ member, offset });
  },
});
