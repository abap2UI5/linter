import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'non-interactive-click-target',
  severity: 'warning',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Use a clickable target for the required action" + ' (' + f.member + ')',
  check({ actions, report }) {
    for (const { trigger, targets } of actions) {
      if (targets.length && targets.every(n => ['Text', 'Label', 'Title'].includes(n.name))) report({ member: trigger, offset: targets[0].offset });
    }
  },
});
