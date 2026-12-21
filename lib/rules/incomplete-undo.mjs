import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'incomplete-undo',
  severity: 'hint',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Check the restore operation and original position" + ' (' + f.member + ')',
  check({ actions, code, report }) {
    if (actions.some(a => a.event === 'UNDO') && !/\bINSERT\b[^.]*\bINDEX\b/i.test(code)) report({ member: 'UNDO' });
  },
});
