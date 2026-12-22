import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'contract-missing-action',
  severity: 'error',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Implement the required event branch" + ' (' + f.member + ')',
  check({ actions, handled, report }) {
    for (const { event } of actions) if (!handled.has(event)) report({ member: event });
  },
});
