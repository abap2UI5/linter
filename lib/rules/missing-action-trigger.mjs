import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'missing-action-trigger',
  severity: 'error',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Wire this event to the required control" + ' (' + f.member + ')',
  check({ actions, report }) {
    for (const { event, trigger, targets } of actions) {
      if (!targets.some(n => n.events.has(event))) report({ member: trigger + ' -> ' + event, offset: targets[0]?.offset });
    }
  },
});
